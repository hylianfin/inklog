import { Card, CardContent, CardTitle } from "@/components/ui/card"

const formulas = [
  {
    name: "Battle score",
    formula: "(2 × kills + 2 × staying alive + specials + ink) ÷ 6",
    text: "Each part compares a player with the average of everyone else in the same battle, so a hard battle isn’t held against anyone. Kills and staying alive count double, because they go with winning the most. In the battles on Inklog up to December 2026, players who scored above 1.20 won 83% of the time, and those below 0.80 won 25%.",
  },
  {
    name: "Parts of the score",
    formula: "2 × the player’s ÷ (the player’s + average of the others)",
    text: "The same as the others is 1.00, and the most is 2.00. An assist is half a kill. Staying alive is worked out the other way around, from deaths. Battles that don’t have the others’ numbers are left out.",
  },
  {
    name: "Win rate",
    formula: "wins ÷ (wins + losses)",
    text: "Draws don’t count, and neither do losses that the game itself excuses. The likely range is the Wilson score interval at 95%, which gets narrower with more battles.",
  },
  {
    name: "Kill ratio",
    formula: "kills ÷ deaths",
    text: "Over all battles together, so that one battle without deaths doesn’t distort it.",
  },
  {
    name: "In a minute",
    formula: "total ÷ minutes played",
    text: "Battles shorter than 30 seconds are left out.",
  },
  {
    name: "Share of the team",
    formula: "the player’s ÷ the team’s total",
    text: "Only for battles with the whole team’s numbers.",
  },
]

/** The formulas, so that anyone can check a number. */
export function HowItWorks() {
  return (
    <Card>
      <CardContent>
        <CardTitle>How these numbers are worked out</CardTitle>
        <dl className="mt-3 grid gap-x-10 md:grid-cols-2">
          {formulas.map(({ name, formula, text }) => (
            <div key={name} className="border-t py-4">
              <dt className="font-bold">{name}</dt>
              <dd>
                <p className="mt-1.5 w-fit rounded-md bg-accent px-2.5 py-1 text-sm font-semibold text-accent-foreground">
                  {formula}
                </p>
                <p className="mt-2 text-sm leading-[1.6] text-muted-foreground">
                  {text}
                </p>
              </dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  )
}
