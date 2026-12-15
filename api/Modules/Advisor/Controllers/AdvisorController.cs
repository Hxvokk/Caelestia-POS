using Api.Modules.Advisor.Contracts;
using Api.Modules.Advisor.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Api.Modules.Advisor.Controllers;

[ApiController]
[Route("api/advisor")]
[Authorize(Roles = "administrador,vendedor")]
public sealed class AdvisorController(IRecommendationService recommendationService) : ControllerBase
{
    [HttpPost("turn")]
    [ProducesResponseType<AdvisorTurnAnswer>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<ActionResult<AdvisorTurnAnswer>> Turn(
        AdvisorTurnRequest request, [FromServices] IRecommendationAiClient aiClient, CancellationToken cancellationToken)
    {
        var response = await aiClient.AnswerTurnAsync(request.Message, request.Needs, request.HasBudget, cancellationToken);
        return response is null ? NoContent() : Ok(response);
    }

    [HttpPost("recommendations")]
    [ProducesResponseType<LaptopRecommendationResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<LaptopRecommendationResponse>> Recommend(
        LaptopRecommendationRequest request,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Needs))
        {
            return BadRequest(new ProblemDetails
            {
                Title = "Describe brevemente lo que necesita el cliente.",
                Status = StatusCodes.Status400BadRequest
            });
        }

        try
        {
            return Ok(await recommendationService.RecommendAsync(request, cancellationToken));
        }
        catch (BudgetExceedsMaximumException exception)
        {
            return BadRequest(new ProblemDetails
            {
                Title = exception.Message,
                Status = StatusCodes.Status400BadRequest
            });
        }
    }

    [HttpPost("compare")]
    [ProducesResponseType<AdvisorCompareResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<AdvisorCompareResponse>> Compare(
        AdvisorCompareRequest request,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Question))
        {
            return BadRequest(new ProblemDetails
            {
                Title = "Escribe la pregunta para comparar los modelos.",
                Status = StatusCodes.Status400BadRequest
            });
        }

        try
        {
            return Ok(await recommendationService.CompareAsync(request, cancellationToken));
        }
        catch (ComparisonModelsUnavailableException exception)
        {
            return BadRequest(new ProblemDetails
            {
                Title = exception.Message,
                Status = StatusCodes.Status400BadRequest
            });
        }
    }
}
