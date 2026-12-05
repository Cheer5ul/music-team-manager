using music_time_manager.Application.Interfaces.Services;
using music_time_manager.Core.Errors;
using music_time_manager.Core.Errors.User;
using music_time_manager.Core.Interfaces;
using music_time_manager.Core.Models;
using music_time_manager.Core.Result;
using music_time_manager.Infrastructure;
using music_time_manager.Persistence.Repositories;

namespace music_time_manager.Application.Services;

public class UserService : IUserService
{
    private readonly IUserRepository _userRepository;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IJwtProvider _jwtProvider;
    private readonly ITelegramNotificationSender _tgNotificationSender;
    private readonly IGroupRepository _groupRepository;
    private static string? _dummyHash;

    public UserService(IUserRepository userRepository,
        IPasswordHasher passwordHasher,
        IJwtProvider jwtProvider,
        ITelegramNotificationSender tgNotificationSender,
        IGroupRepository groupRepository)
    {
        _groupRepository = groupRepository;
        _tgNotificationSender = tgNotificationSender;
        _userRepository = userRepository;
        _passwordHasher = passwordHasher;
        _jwtProvider = jwtProvider;
    }

    public async Task<Result> Create(string username, string password, CancellationToken ct = default)
    {
        var isNameUsed = await _userRepository.GetByUsername(username, ct);
        if (isNameUsed != null) return Result.Failures([UserErrors.NameAlreadyUsed(username)]);

        var validatePassword = User.ValidatePassword(password);
        if(validatePassword.IsFailure) return Result.Failures(validatePassword.Errors);

        var passwordHash = _passwordHasher.Generate(password);

        var user = User.Create(username, passwordHash);
        if(user.IsFailure) return Result.Failures(user.Errors);

        await _userRepository.Create(user.Value!, ct);

        await _tgNotificationSender.NotifySiteAdminsAsync(
            $"New user '{username}' is waiting for approval.", ct);

        return Result.Success;
    }

    public async Task<ResultT<string>> Login(string username, string password, CancellationToken ct = default)
    {
        var user = await _userRepository.GetByUsername(username, ct);
        if (user == null)
        {
            // Hash anyway so response time does not reveal which usernames exist.
            _dummyHash ??= _passwordHasher.Generate(Guid.NewGuid().ToString());
            _passwordHasher.Verify(password, _dummyHash);
            return ResultT<string>.Failures([UserErrors.FailedToLogin()]);
        }

        var result = _passwordHasher.Verify(password, user.PasswordHash);

        if (result == false)
        {
            return ResultT<string>.Failures([UserErrors.FailedToLogin()]);
        }

        // Pending users may log in: the app shows them a "waiting for approval" screen.
        if (user.Status is UserStatus.Rejected or UserStatus.Banned)
        {
            return ResultT<string>.Failures([UserErrors.AccessDenied()]);
        }

        var token = _jwtProvider.GenerateToken(user);

        return ResultT<string>.Success(token);
    }

    public async Task<ResultT<User>> GetByUsername(string username, CancellationToken ct = default)
    {
        var user = await _userRepository.GetByUsername(username, ct);

        if (user == null) return ResultT<User>.Failures([UserErrors.DoesNotExist(username)]);

        return ResultT<User>.Success(user);
    }

    public async Task<ResultT<User>> GetById(Guid id, CancellationToken ct = default)
    {
        var user = await _userRepository.GetById(id, ct);
        if(user == null) return ResultT<User>.Failures([UserErrors.DoesNotExist()]);

        return ResultT<User>.Success(user);
    }

    public async Task<ResultT<(int CompletedCount, int MissedCound)>> GetStats(Guid groupId, Guid userId, CancellationToken ct = default)
    {
        // Stats only for members of this group: outsiders look like they do not exist.
        if (await _groupRepository.GetRole(groupId, userId, ct) is null)
            return ResultT<(int CompletedCount, int MissedCound)>.Failures([GroupErrors.MemberNotFound(userId)]);

        var stats = await _userRepository.GetStats(groupId, userId, ct);

        return ResultT<(int CompletedCount, int MissedCound)>.Success(stats);
    }

    public async Task<Result> UpdateUsername(Guid id, string newUsername, CancellationToken ct = default)
    {
        var validateNewUsername = User.UpdateUsername(newUsername);
        if(validateNewUsername.IsFailure) return Result.Failures(validateNewUsername.Errors);

        var doesUserExist = await _userRepository.GetById(id, ct);
        if (doesUserExist is null) return Result.Failures([UserErrors.DoesNotExist(id)]);

        var nameOwner = await _userRepository.GetByUsername(newUsername, ct);
        if (nameOwner is not null && nameOwner.Id != id) return Result.Failures([UserErrors.NameAlreadyUsed(newUsername)]);

        await _userRepository.UpdateUsername(id, newUsername, ct);
        return Result.Success;
    }

    public async Task<Result> UpdatePassword(Guid id, string currentPassword, string newPassword, CancellationToken ct = default)
    {
        var user = await _userRepository.GetById(id, ct);
        if (user is null) return Result.Failures([UserErrors.DoesNotExist(id)]);

        var isPasswordCorrect = _passwordHasher.Verify(currentPassword,  user.PasswordHash);
        if (!isPasswordCorrect)
        {
            return Result.Failures([UserErrors.IncorrectCurrentPassword()]);
        }

        var validateNewPassword = User.ValidatePassword(newPassword);
        if(validateNewPassword.IsFailure) return Result.Failures([UserErrors.InvalidPassword()]);

        var passwordHash = _passwordHasher.Generate(newPassword);

        await _userRepository.UpdatePassword(id, passwordHash, ct);
        return Result.Success;
    }

    public async Task<Result> Delete(Guid id, CancellationToken ct = default)
    {
        await _userRepository.Delete(id, ct);
        return Result.Success;
    }

    public async Task<ResultT<List<User>>> GetByStatus(UserStatus? status, CancellationToken ct = default)
    {
        return ResultT<List<User>>.Success(await _userRepository.GetByStatus(status, ct));
    }

    public async Task<ResultT<long>> SetAvatar(Guid userId, byte[] data, CancellationToken ct = default)
    {
        // Trust the bytes, not the client's content type: only real images get stored.
        var contentType = data.Length is > 0 and <= User.MAX_AVATAR_BYTES ? User.DetectImageType(data) : null;
        if (contentType is null) return ResultT<long>.Failures([UserErrors.InvalidAvatar()]);

        return ResultT<long>.Success(await _userRepository.SetAvatar(userId, data, contentType, ct));
    }

    public async Task<Result> SetStatus(Guid actorId, Guid userId, UserStatus status, CancellationToken ct = default)
    {
        if (actorId == userId) return Result.Failures([UserErrors.CannotChangeOwnStatus()]);

        var user = await _userRepository.GetById(userId, ct);
        if (user is null) return Result.Failures([UserErrors.DoesNotExist(userId)]);
        if (user.IsSiteAdmin) return Result.Failures([UserErrors.CannotChangeAdminStatus()]);

        await _userRepository.UpdateStatus(userId, status, ct);
        return Result.Success;
    }
}
