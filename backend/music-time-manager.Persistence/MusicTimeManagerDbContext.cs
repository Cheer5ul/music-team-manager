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
    public DbSet<ReleaseEntity> Releases { get; set; }
    public DbSet<TrackEntity> Tracks { get; set; }
    public DbSet<TrackVersionEntity> TrackVersions { get; set; }
    public DbSet<TrackCommentEntity> TrackComments { get; set; }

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
        modelBuilder.Entity<ReleaseEntity>(b =>
        {
            b.HasKey(r => r.Id);
            b.Property(r => r.Title).HasMaxLength(music_time_manager.Core.Models.ReleaseRules.MAX_TITLE_LENGTH).IsRequired();
            b.HasOne(r => r.Group).WithMany().HasForeignKey(r => r.GroupId).OnDelete(DeleteBehavior.Cascade);
            b.HasIndex(r => new { r.GroupId, r.ReleaseDate });
        });
        modelBuilder.Entity<TrackEntity>(b =>
        {
            b.HasKey(t => t.Id);
            b.Property(t => t.Title).HasMaxLength(music_time_manager.Core.Models.TrackRules.MAX_TITLE_LENGTH).IsRequired();
            b.HasOne(t => t.Release).WithMany().HasForeignKey(t => t.ReleaseId).OnDelete(DeleteBehavior.Cascade);
            b.HasIndex(t => new { t.GroupId, t.ReleaseId, t.Position });
        });
        modelBuilder.Entity<TrackVersionEntity>(b =>
        {
            b.HasKey(v => v.Id);
            b.Property(v => v.ObjectKey).HasMaxLength(300).IsRequired();
            b.Property(v => v.FileName).HasMaxLength(200).IsRequired();
            b.Property(v => v.ContentType).HasMaxLength(50).IsRequired();
            b.HasOne(v => v.Track).WithMany(t => t.Versions).HasForeignKey(v => v.TrackId).OnDelete(DeleteBehavior.Cascade);
            // Two finished uploads of one track never share a number.
            b.HasIndex(v => new { v.TrackId, v.Number }).IsUnique();
        });
        modelBuilder.Entity<TrackCommentEntity>(b =>
        {
            b.HasKey(c => c.Id);
            b.Property(c => c.Text).HasMaxLength(music_time_manager.Core.Models.TrackRules.MAX_COMMENT_LENGTH).IsRequired();
            b.Property(c => c.Kind).HasConversion<string>().HasMaxLength(20).IsRequired();
            b.HasOne(c => c.Version).WithMany(v => v.Comments).HasForeignKey(c => c.VersionId).OnDelete(DeleteBehavior.Cascade);
            b.HasOne(c => c.Parent).WithMany().HasForeignKey(c => c.ParentId).OnDelete(DeleteBehavior.Cascade);
            b.HasIndex(c => c.VersionId);
        });

        base.OnModelCreating(modelBuilder);
    }
}