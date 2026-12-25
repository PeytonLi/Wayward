import type { Revision } from "./domain";
export function parse(text: string): Partial<Revision> | null {
  const match = text
    .trim()
    .match(
      /^(?:at reception[,.]?\s*)?go (east|west)[,.]?\s+take (?:the )?(?:(east|west) )?(lift|stairs|elevator) to level (?:2|two)[,.]?\s+continue to the junction[,.]?\s+follow signs for ([a-z -]{1,70})[.]?$/i,
    );
  if (!match || (match[2] && match[1].toLowerCase() !== match[2].toLowerCase()))
    return null;
  return {
    side: match[1].toLowerCase() === "east" ? "East" : "West",
    transport: match[3].toLowerCase() === "stairs" ? "Stairs" : "Lift",
    sign: match[4].trim(),
  };
}
