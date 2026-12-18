using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Metadata.Conventions;
using Nti.Api.Common;
using Nti.Api.Models.Entities;
using System.IdentityModel.Tokens.Jwt;

namespace Nti.Api.Data;

/// <summary>
/// 寫入端的 DbContext（docs/10 §8.1）。<b>schema 的權威來源是本專案的 Migration</b>，
/// 不是 <c>db/</c>——後者為參考實作與交付腳本。
/// <para>讀取一律走 <c>Services/Dapper/</c> 的 ReadService，不從這裡查。</para>
/// </summary>
public class AppDbContext(
    DbContextOptions<AppDbContext> options,
    IHttpContextAccessor?          httpContextAccessor = null,
    Services.DroppedMediaPaths?    droppedMedia        = null)
    : DbContext(options)
{
    // ── 系統（docs/08 §4.14）────────────────────────────────────────────────
    public DbSet<Role>           Role           => Set<Role>();
    public DbSet<RolePermission> RolePermission => Set<RolePermission>();
    public DbSet<AdminUser>      AdminUser      => Set<AdminUser>();
    public DbSet<EmailLog>       EmailLog       => Set<EmailLog>();
    public DbSet<AdminLoginFailure> AdminLoginFailure => Set<AdminLoginFailure>();

    // ── 共用主檔（§4.1）─────────────────────────────────────────────────────
    public DbSet<Category>     Category     => Set<Category>();
    public DbSet<CategoryI18n> CategoryI18n => Set<CategoryI18n>();
    public DbSet<SiteSetting>  SiteSetting  => Set<SiteSetting>();

    // ── 內容單元 01–14（§4.2–§4.10）─────────────────────────────────────────
    public DbSet<HomeBanner>           HomeBanner           => Set<HomeBanner>();
    public DbSet<HomeBannerI18n>       HomeBannerI18n       => Set<HomeBannerI18n>();
    public DbSet<Solution>             Solution             => Set<Solution>();
    public DbSet<SolutionI18n>         SolutionI18n         => Set<SolutionI18n>();
    public DbSet<SolutionItem>         SolutionItem         => Set<SolutionItem>();
    public DbSet<SolutionItemI18n>     SolutionItemI18n     => Set<SolutionItemI18n>();
    public DbSet<Project>              Project              => Set<Project>();
    public DbSet<ProjectI18n>          ProjectI18n          => Set<ProjectI18n>();
    public DbSet<News>                 News                 => Set<News>();
    public DbSet<NewsI18n>             NewsI18n             => Set<NewsI18n>();
    public DbSet<Tag>                  Tag                  => Set<Tag>();
    public DbSet<TagI18n>              TagI18n              => Set<TagI18n>();
    public DbSet<NewsTag>              NewsTag              => Set<NewsTag>();
    public DbSet<Vlog>                 Vlog                 => Set<Vlog>();
    public DbSet<VlogI18n>             VlogI18n             => Set<VlogI18n>();
    public DbSet<Faq>                  Faq                  => Set<Faq>();
    public DbSet<FaqI18n>              FaqI18n              => Set<FaqI18n>();
    public DbSet<IndustryTrend>        IndustryTrend        => Set<IndustryTrend>();
    public DbSet<IndustryTrendI18n>    IndustryTrendI18n    => Set<IndustryTrendI18n>();
    public DbSet<Certification>        Certification        => Set<Certification>();
    public DbSet<CertificationI18n>    CertificationI18n    => Set<CertificationI18n>();
    public DbSet<CertificationListItem>     CertificationListItem     => Set<CertificationListItem>();
    public DbSet<CertificationListItemI18n> CertificationListItemI18n => Set<CertificationListItemI18n>();
    public DbSet<PerformanceMetric>         PerformanceMetric         => Set<PerformanceMetric>();
    public DbSet<PerformanceMetricI18n>     PerformanceMetricI18n     => Set<PerformanceMetricI18n>();
    public DbSet<SustainabilityGoal>        SustainabilityGoal        => Set<SustainabilityGoal>();
    public DbSet<SustainabilityGoalI18n>    SustainabilityGoalI18n    => Set<SustainabilityGoalI18n>();
    public DbSet<ClientLogo>           ClientLogo           => Set<ClientLogo>();
    public DbSet<FacilityItem>         FacilityItem         => Set<FacilityItem>();
    public DbSet<FacilityItemI18n>     FacilityItemI18n     => Set<FacilityItemI18n>();
    public DbSet<JobPosting>           JobPosting           => Set<JobPosting>();
    public DbSet<JobPostingI18n>       JobPostingI18n       => Set<JobPostingI18n>();
    public DbSet<SupplierNotice>       SupplierNotice       => Set<SupplierNotice>();
    public DbSet<SupplierNoticeI18n>   SupplierNoticeI18n   => Set<SupplierNoticeI18n>();
    public DbSet<SupplierSpec>         SupplierSpec         => Set<SupplierSpec>();
    public DbSet<SupplierSpecI18n>     SupplierSpecI18n     => Set<SupplierSpecI18n>();
    public DbSet<SupplierDownload>     SupplierDownload     => Set<SupplierDownload>();
    public DbSet<SupplierDownloadI18n> SupplierDownloadI18n => Set<SupplierDownloadI18n>();
    public DbSet<SupplierAccount>      SupplierAccount      => Set<SupplierAccount>();
    public DbSet<SupplierDownloadLog>  SupplierDownloadLog  => Set<SupplierDownloadLog>();

    // ── 頁面／SEO（§4.11）───────────────────────────────────────────────────
    public DbSet<Page>     Page     => Set<Page>();
    public DbSet<PageI18n> PageI18n => Set<PageI18n>();
    public DbSet<PageText> PageText => Set<PageText>();
    public DbSet<PageGalleryImage> PageGalleryImage => Set<PageGalleryImage>();
    public DbSet<Redirect> Redirect => Set<Redirect>();

    // ── 表單（§4.12）────────────────────────────────────────────────────────
    public DbSet<QuoteRequest>    QuoteRequest    => Set<QuoteRequest>();
    public DbSet<QuoteAttachment> QuoteAttachment => Set<QuoteAttachment>();
    public DbSet<ContactMessage>  ContactMessage  => Set<ContactMessage>();

    // ── 會員與訂單（§4.13，P6）──────────────────────────────────────────────

    // ── 預留（§4.15，待客戶確認）────────────────────────────────────────────
    public DbSet<NewsletterSubscriber> NewsletterSubscriber => Set<NewsletterSubscriber>();

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        // 時間欄一律 DATETIME2(0) 存 UTC（docs/08 §2.2），逐欄寫會漏
        configurationBuilder.Properties<DateTime>().HaveColumnType("datetime2(0)");


        // ★ 關掉「每個外鍵自動建索引」的慣例。
        //   Azure SQL Basic 只有 5 DTU / 2GB，索引寧缺勿濫（docs/08 §5）：35 條外鍵會變成
        //   35 個索引，其中大多數（i18n 側表的 FK 是 PK 前導欄、選填分類欄）根本用不到。
        //   真正需要的 FK 支撐索引由 0003 明列 4 條，已逐條寫在各 Configuration 裡。
        configurationBuilder.Conventions.Remove(typeof(ForeignKeyIndexConvention));
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // 具名 DEFAULT 約束（DF_<表>_<欄>）。匿名約束在各環境會拿到不同的隨機名稱
        // （DF__HomeBanner__Sort__1B0907CE），使「改預設值」的 migration 無法跨環境重播；
        // db/verify/verify.sql 也直接斷言「匿名約束數 = 0」。
        modelBuilder.UseNamedDefaultConstraints();

        // Entity 設定一律寫在 Data/Configurations/<Entity>Configuration.cs
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);

        AlwaysWriteColumnsWithDefaults(modelBuilder);
    }

    /// <summary>
    /// 讓「預設值為 true 的欄位」存得進 false。
    /// <para>
    /// <c>HasDefaultValue(...)</c> 會把欄位標成 <see cref="ValueGenerated.OnAdd"/>，
    /// EF 因此在值等於 CLR 預設值（bool 即 false）時<b>把整欄從 INSERT 拿掉</b>、改讓 DB 預設值生效。
    /// 於是 <c>IsPublished = false</c> 進 DB 會變成 1 —— 而且不會有任何錯誤訊息。
    /// </para>
    /// <para>
    /// 這不只是種子的問題：任何一筆「先建好、暫不上架」的內容都會被靜默上架，
    /// 預留的 <c>green-csr</c> 頁也會從 noindex 變成可被索引。
    /// 改成 <see cref="ValueGenerated.Never"/> 後 EF 一律照實寫入，
    /// 「程式寫什麼」與「DB 存什麼」不再有落差；DDL 的 DEFAULT 約束不受影響（仍會建立），
    /// 只是改由手寫 SQL 之類的路徑才會用到它。
    /// </para>
    /// <para>
    /// 只挑 bool：字串預設值（<c>Status='New'</c>）的 CLR 預設是 null，永遠不會等於實際值；
    /// 數值預設值（<c>SortOrder=0</c>）省略後 DB 補的就是同一個 0，兩者都沒有這個問題。
    /// 範圍放大到全型別會連 IDENTITY 主鍵一起改掉。
    /// </para>
    /// <para>用迴圈掃全模型而不是逐欄補：之後新增的表一樣會踩到這個坑。</para>
    /// </summary>
    private static void AlwaysWriteColumnsWithDefaults(ModelBuilder modelBuilder)
    {
        foreach (var entityType in modelBuilder.Model.GetEntityTypes())
            foreach (var property in entityType.GetProperties())
                if (property.ClrType == typeof(bool) && property.GetDefaultValue() is not null)
                    property.ValueGenerated = ValueGenerated.Never;
    }

    /// <summary>
    /// 統一填稽核欄位（docs/10 §8.4）：新增填 CreatedAt/By、修改填 UpdatedAt/By。
    /// <para>
    /// <b>刪除是真刪</b>（2026-09-09）：<c>Remove()</c> 就是 <c>DELETE</c>，這裡不再把它改寫成
    /// <c>IsDeleted = 1</c>。軟刪的那一列從清單消失、前台也查不到，卻仍佔著 slug 這類唯一鍵，
    /// 操作者看到的是「刪了卻沒刪掉，而且同一個名字再也建不回來」。
    /// 子表（<c>*I18n</c>、方案品項、報價附件）由 FK 的 <c>ON DELETE CASCADE</c> 一起帶走。
    /// </para>
    /// <para>
    /// <c>IsDeleted</c> 欄位與查詢裡的 <c>IsDeleted = 0</c> 條件刻意保留：既有索引與 Dapper SQL
    /// 都依賴它，日後若要對特定表恢復軟刪也不必再開一次遷移。現在沒有任何一處寫入它。
    /// </para>

    /// </summary>
    public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        var now    = Clock.UtcNow;   // 稽核欄位存 UTC（docs/08 §2.2），與 DDL 的 SYSUTCDATETIME() 預設值一致
        var userId = CurrentAdminUserId();

        foreach (var entry in ChangeTracker.Entries<IAuditable>())
        {
            switch (entry.State)
            {
                case EntityState.Added:
                    entry.Entity.CreatedAt = now;
                    entry.Entity.CreatedBy = userId;
                    break;

                case EntityState.Modified:
                    entry.Entity.UpdatedAt = now;
                    entry.Entity.UpdatedBy = userId;
                    break;

                // Deleted 不再改寫：刪除就是刪除（見上方註解）
            }
        }

        SanitizeRichText();
        CollectDroppedMediaPaths();

        return base.SaveChangesAsync(cancellationToken);
    }

    /// <summary>
    /// 所有名稱以 <c>Html</c> 結尾的字串欄位（News.BodyHtml、Faq.AnswerHtml、Solution.IntroHtml…）
    /// 存檔前一律過 <see cref="RichTextSanitizer"/>。放在 SaveChanges 而不是各個 handler：
    /// 新增富文本欄位或新的寫入路徑（匯入、批次）時不會漏掉（2026-11-27 弱點掃描）。
    /// 必須在 <see cref="CollectDroppedMediaPaths"/> 之前——那裡比對的是清洗後實際存進去的 &lt;img src&gt;。
    /// </summary>
    private void SanitizeRichText()
    {
        foreach (var entry in ChangeTracker.Entries())
        {
            if (entry.State is not (EntityState.Added or EntityState.Modified)) continue;

            foreach (var prop in entry.Properties)
            {
                if (prop.Metadata.ClrType != typeof(string) || !prop.Metadata.Name.EndsWith("Html", StringComparison.Ordinal))
                    continue;
                if (entry.State == EntityState.Modified && !prop.IsModified) continue;

                var raw   = prop.CurrentValue as string;
                var clean = RichTextSanitizer.Sanitize(raw);
                if (!string.Equals(raw, clean, StringComparison.Ordinal)) prop.CurrentValue = clean;
            }
        }
    }

    /// <summary>
    /// 記下這次存檔「被拿掉引用」的檔案路徑，交給 <see cref="Services.IMediaCleaner"/>
    /// 在存檔成功後真的刪掉（換圖、按「移除」、整筆刪除都算）。
    /// <para>
    /// 判斷只看 <b>OriginalValue → CurrentValue</b>，所以 handler 必須是先讀出實體再改欄位
    /// （本專案的寫法都是）；對 detached 實體用 <c>Update()</c> 的話 EF 沒有舊值可比，
    /// 舊檔會漏掉，那時就退回夜間的孤兒檔清除。
    /// </para>
    /// <para>
    /// 這裡只放進袋子、不刪檔：存檔失敗要回滾的是資料庫，檔案卻刪不回來。
    /// </para>
    /// <para>
    /// ⚠ <b>刪一整筆時，子表（<c>*I18n</c>）是由 FK 的 CASCADE 帶走的，不會經過 ChangeTracker</b>，
    /// 所以內文插圖看不到。那批仍由夜間掃描收（過了 7 天寬限期）。
    /// </para>
    /// </summary>
    private void CollectDroppedMediaPaths()
    {
        if (droppedMedia is null) return;   // 設計期（dotnet ef）與測試不注入這個服務

        foreach (var entry in ChangeTracker.Entries())
        {
            if (entry.State is not (EntityState.Modified or EntityState.Deleted)) continue;
            if (MediaPaths.IsNonMediaEntity(entry.Metadata.ClrType)) continue;

            var deleting  = entry.State == EntityState.Deleted;
            var container = MediaPaths.ContainerFor(entry.Metadata.ClrType);

            foreach (var property in entry.Properties)
            {
                if (property.Metadata.ClrType != typeof(string)) continue;
                if (property.OriginalValue is not string before || string.IsNullOrWhiteSpace(before)) continue;

                // 刪除時 CurrentValue 仍是實體上的舊值，但那筆馬上就不存在了 → 一律當成沒有新值
                var after = deleting ? null : property.CurrentValue as string;
                var name  = property.Metadata.Name;

                if (MediaPaths.IsFilePathField(name))
                {
                    if (!string.Equals(before, after, StringComparison.OrdinalIgnoreCase))
                        droppedMedia.Add(before, container);
                }
                else if (MediaPaths.IsRichTextField(name))
                {
                    var stillThere = MediaPaths.ExtractImagePaths(after);

                    foreach (var path in MediaPaths.ExtractImagePaths(before))
                        if (!stillThere.Contains(path))
                            droppedMedia.Add(path);
                }
            }
        }
    }

    /// <summary>目前登入的後台管理員 Id（來自 JWT 的 sub claim）；公開端點寫入時為 null。</summary>
    private int? CurrentAdminUserId()
    {
        var sub = httpContextAccessor?.HttpContext?.User?.FindFirst(JwtRegisteredClaimNames.Sub)?.Value;
        return int.TryParse(sub, out var id) ? id : null;
    }
}
