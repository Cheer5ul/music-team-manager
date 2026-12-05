namespace music_time_manager.API.Middlewares;

/// <summary>
/// CSRF guard. The auth cookie is SameSite=None (frontend and API are on different sites),
/// so a foreign page could make the browser send it with a plain form POST.
/// A custom header cannot be set cross-origin without passing CORS, so requiring it on
/// state-changing requests blocks such forged requests.
/// </summary>
public sealed class CsrfHeaderMiddleware(RequestDelegate next)
{
    public const string HeaderName = "X-Requested-With";

    public Task InvokeAsync(HttpContext context)
    {
        var method = context.Request.Method;
        var safe = HttpMethods.IsGet(method) || HttpMethods.IsHead(method) || HttpMethods.IsOptions(method);
        if (safe || context.Request.Headers.ContainsKey(HeaderName)) return next(context);

        context.Response.StatusCode = StatusCodes.Status400BadRequest;
        return context.Response.WriteAsJsonAsync(new
        {
            type = "Request.MissingCsrfHeader",
            title = "Missing CSRF header",
            status = 400,
            detail = $"State-changing requests must include the {HeaderName} header.",
        });
    }
}
