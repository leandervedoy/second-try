import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";

import { apiError } from "./api-route";
import { parseSuggestion, SUGGESTION_INSTRUCTIONS, SUGGESTION_SCHEMA, suggestionPrompt, type ConditionSuggestion } from "./condition-suggestion";

/** Asks the model for one of Vedoy's condition grades from the seller's photos and description. */
export async function suggestCondition(item: { title: string; category: string; description: string }, photoUrls: string[]): Promise<ConditionSuggestion> {
  let text = "";
  try {
    const stream = await streamResponse({
      model: "openai/gpt-6-astra",
      instructions: SUGGESTION_INSTRUCTIONS,
      input: [
        {
          role: "user",
          content: [
            { type: "input_text", text: suggestionPrompt(item, photoUrls.length) },
            ...photoUrls.map((url) => ({ type: "input_image" as const, image_url: url, detail: "auto" as const })),
          ],
        },
      ],
      text: { format: { type: "json_schema", name: "condition_suggestion", schema: SUGGESTION_SCHEMA, strict: true } },
    });
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") text += event.delta;
    }
  } catch (error) {
    if (!(error instanceof GatewayError)) throw error;
    console.error("condition suggestion failed", error.code, error.httpStatus, JSON.stringify(error.ids ?? {}));
    if (error.httpStatus === 402) throw apiError(503, "Suggestions are paused");
    if (error.httpStatus === 429) throw apiError(429, "Too many suggestions right now");
    throw apiError(502, "No suggestion");
  }
  const suggestion = parseSuggestion(text);
  if (!suggestion) throw apiError(502, "No suggestion");
  return suggestion;
}
