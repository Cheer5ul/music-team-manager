using Microsoft.EntityFrameworkCore;

namespace music_time_manager.Persistence;

public class DbInitializer
{
    public static async Task InitializeAsync(MusicTimeManagerDbContext dbContext)
    {
        // Migrate, not EnsureCreated: EnsureCreated skips __EFMigrationsHistory and breaks later migrations.
        await dbContext.Database.MigrateAsync();
    }
}