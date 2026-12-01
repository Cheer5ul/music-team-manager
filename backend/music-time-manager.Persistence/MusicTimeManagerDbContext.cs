using Microsoft.EntityFrameworkCore;
using music_time_manager.Persistence.Configurations;
using music_time_manager.Persistence.Entities;

namespace music_time_manager.Persistence;

public class MusicTimeManagerDbContext : DbContext
{
    public MusicTimeManagerDbContext(DbContextOptions<MusicTimeManagerDbContext> options)
        : base(options) { }
    public MusicTimeManagerDbContext() { }

    public DbSet<UserEntity> Users { get; set; }
    public DbSet<TaskEntity> Tasks { get; set; }
    public DbSet<SubtaskEntity> Subtasks { get; set; }
    public DbSet<TaskAssigneeEntity> TaskAssignees { get; set; }
    public DbSet<SubtaskAssigneeEntity> SubtaskAssignees { get; set; }
    public DbSet<TelegramLinkEntity> TelegramLinks { get; set; }
    public DbSet<TelegramLinkTokenEntity> TelegramLinkTokens { get; set; }
    public DbSet<GroupEntity> Groups { get; set; }
    public DbSet<UserAvatarEntity> UserAvatars { get; set; }
    public DbSet<GroupMemberEntity> GroupMembers { get; set; }
    public DbSet<InviteCodeEntity> InviteCodes { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfiguration(new UserEntityConfiguration());
        modelBuilder.ApplyConfiguration(new TaskEntityConfiguration());
        modelBuilder.ApplyConfiguration(new SubtaskEntityConfiguration());
        modelBuilder.ApplyConfiguration(new TaskAssigneeEntityConfiguration());
        modelBuilder.ApplyConfiguration(new SubtaskAssigneeEntityConfiguration());
        modelBuilder.ApplyConfiguration(new TelegramLinkEntityConfiguration());
        modelBuilder.ApplyConfiguration(new TelegramLinkTokenEntityConfiguration());
        modelBuilder.ApplyConfiguration(new GroupEntityConfiguration());
        modelBuilder.Entity<UserAvatarEntity>(b =>
        {
            b.HasKey(a => a.UserId);
            b.Property(a => a.ContentType).HasMaxLength(30).IsRequired();
        });
        modelBuilder.ApplyConfiguration(new GroupMemberEntityConfiguration());
        modelBuilder.ApplyConfiguration(new InviteCodeEntityConfiguration());

        base.OnModelCreating(modelBuilder);
    }
}