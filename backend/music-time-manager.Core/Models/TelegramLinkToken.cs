using music_time_manager.Core.Errors;
using music_time_manager.Core.Result;

namespace music_time_manager.Core.Models;

public class TelegramLinkToken
{
    public const int LINK_TOKEN_EXPIRES_AFTER_MINUTES = 10;
    public Guid UserId { get; private set; }
    public string Token { get; private set; }
    public DateTime ExpiresAt { get; private set; }

    private TelegramLinkToken(Guid userId, string token, DateTime expiresAt)
    {
        UserId = userId;
        Token = token;
        ExpiresAt = expiresAt;
    }

    public static ResultT<TelegramLinkToken> Create(Guid userId)
    {
        string token = GenerateToken();

        DateTime expiresAt = DateTime.UtcNow + TimeSpan.FromMinutes(LINK_TOKEN_EXPIRES_AFTER_MINUTES);

        var tgLinkToken = new TelegramLinkToken(userId, token, expiresAt);
        return ResultT<TelegramLinkToken>.Success(tgLinkToken);
    }

    public static TelegramLinkToken Reconstitute(Guid userId, string token, DateTime expiresAt)
    {
        return new TelegramLinkToken(userId, token, expiresAt);
    }

    public bool IsValid(DateTime now) => ExpiresAt > now;

    public ResultT<string> UpdateToken(TelegramLinkToken linkToken)
    {
        if (linkToken.IsValid(DateTime.UtcNow))
        {
            return ResultT<string>.Failures([TelegramErrors.TokenStillValid()]);
        }

        return ResultT<string>.Success(GenerateToken());
    }

    // Whoever has the token links their Telegram chat to the account, so it must be unguessable.
    // 24 random bytes -> 32 base64url chars, fits Telegram's /start payload limit (64, [A-Za-z0-9_-]).
    private static string GenerateToken() =>
        Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(24))
            .Replace('+', '-').Replace('/', '_').TrimEnd('=');
}
