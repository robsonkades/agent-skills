# Disagreement and escalation

## Separate the checkable claim from the preference

Most technical arguments contain both, tangled together, and only one of them can be settled by
evidence. Untangling them is the whole technique.

| Statement                                    | Kind                              | How it ends                                                                                             |
| -------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------- |
| "This will deadlock under concurrent update" | Checkable                         | Inspect lock order and construct the claimed interleaving; a passing stress test does not prove absence |
| "This won't scale"                           | Checkable, once quantified        | Ask: at what load, measured how?                                                                        |
| "This is over-engineered"                    | Preference, until it names a cost | Ask which abstraction, and what it costs to keep                                                        |
| "Nobody uses that pattern any more"          | Neither                           | Not an argument. Ask what problem it causes here.                                                       |

For a checkable claim, agree what evidence would distinguish the competing explanations.
A measurement can test a latency claim; it cannot decide how much budget extra latency
margin is worth. Make that trade-off explicit for the authorized decision owner rather than
inventing a test that will choose the priority.

When the disagreement genuinely is about preference — layout, naming style, which of two
equivalent structures — follow established conventions and the decision owner's remit;
otherwise defer to the person doing the work
([Code review](../code-review/guide.md)).

## Questions that can change the recommendation

State the disputed premise fairly before challenging it. A useful question seeks a missing
constraint or distinguishing evidence and explains why the answer matters. "Why would we
ship something this slow?" asks for a defense of your conclusion; it cannot establish the
constraint. Check the supplied context first, and do not ask the recipient to repeat it.

For example, with an illustrative six-hour rehearsal and a two-hour window:

> "The backfill rehearsal took six hours. Does the two-hour limit cover the whole job, or
> customer-visible interruption? That determines whether total runtime rules this approach out."

- **The limit covers the whole job:** retain the runtime objection. The next decision is
  whether to validate a shorter approach or seek an authorized change to the window.
- **The limit covers interruption only:** withdraw the inference that six hours of runtime
  violates that limit. Check interruption and read-path correctness during backfill before
  recommending release; the reply alone does not establish those facts.

Acknowledge a valid correction without hedging the unchanged measurement: "I treated total
runtime as downtime; that was the wrong constraint. The release recommendation now depends
on the interruption check." If the reply does not resolve the disputed premise, name what
remains open. Do not silently retain the old recommendation or agree merely to end friction.

## Ending a two-round argument

Two rounds with no new information means the exchange has stopped producing anything. The next
message should be one of:

- **A test or a measurement.** "I'll write the concurrent case and we'll see."
- **A timebox.** "Let's spend an hour checking the disputed claim against agreed criteria;
  if inconclusive, we'll report that to the decision owner."
- **A decision by whoever owns it**, stated as such: "This is your area — I've registered my
  concern about the lock scope; going with your call."
- **An escalation**, if the consequence is large and neither of you owns it.

What it should not be: the same argument in different words, or a longer version. Repeating
an unchanged argument indefinitely adds no evidence. Two rounds is a practical
prompt to change approach, not a mandatory threshold for urgent escalation.
A timebox bounds the investigation, not the validity of a claim: failing to reproduce a
failure during that hour does not by itself establish safety.

## Disagree and commit

Once an authorized decision is made within applicable constraints, implement it properly.
Record a reconsideration trigger; new material evidence or a breached constraint warrants
reopening the decision rather than silent compliance or a deliberately poor implementation.

Record the positions and decision ownership in the decision record
(architecture-governance (Decision records)), naming what you expect to go wrong and what would show it.
That serves two purposes — it is a fair record, and if the predicted problem appears, there
is a documented signal to act on rather than an argument about who said what.

Keep personal dissent out of source comments: `// this is a bad idea but I was overruled` is
directed at a colleague and gives future maintainers no technical reason. Preserve a neutral
comment explaining a non-obvious constraint or trade-off when it is needed to maintain the
code correctly, linking to the decision record for the discussion.

## Disagreeing with someone more senior

Keep the evidence and consequence clear regardless of seniority. Ask about missing context
when useful; do not weaken a verified claim merely because its recipient is more senior:

> "I might be missing context — with the pool at 5 connections, my measurement shows checkout
> queueing at about 200 rps, and we peak at 400. Is there a reason to keep it low that I'm not
> seeing?"

This is not deference for its own sake. It genuinely might be that they know something you do
not — a constraint from the vendor, a limit in the network — and the question surfaces it in one
round. If there is no such reason, you have made the point without requiring anyone to lose an
argument.

If overruled on something you believe is genuinely dangerous — data loss, security, a legal
obligation — say so once, explicitly and in writing, with the specific consequence:

> "To be clear about my position: with this configuration, a partial failure leaves orders
> charged but not recorded, and we have no recovery path demonstrated. I recommend delaying
> this change until the owner decides on a reconciliation path or an acceptable alternative."

Identify who can accept the risk and which constraints cannot be waived by that decision.
Follow the applicable incident or review procedure; a recorded objection alone does not
make an unsafe or unauthorized action acceptable.

## Escalating

Escalate when the decision is above the level where it is currently stuck, not when you are
losing.

Legitimate triggers:

- The decision requires authority nobody in the conversation has (budget, legal, cross-team
  priority).
- Two teams have conflicting commitments and neither can unilaterally yield.
- A risk you have raised has been acknowledged and not decided, and the window to act is
  closing.
- Something is unsafe — data loss, a security exposure, a legal obligation.

**Normally tell the person and prefer escalating together.** Use the designated urgent or
confidential reporting channel when prior notification would delay containment, expose
sensitive information or undermine that channel. Notification is not a prerequisite to
raising an urgent risk. Share only the details the recipients need.

What the escalation message contains:

1. The decision needed, stated as a question with options — not "please advise".
2. What each option costs, in their terms.
3. The positions held, fairly represented, including the one you disagree with.
4. Your recommendation and its reason.
5. The date by which the decision stops being useful.

Represent the other position fairly; if it is unknown, say so. Missing context need not
delay an urgent escalation.

## For an agent

- Do not escalate to the user for a decision you can make from the code and the conventions in
  front of you. Ask when the readings diverge materially, and batch the questions
  ([Requirements and acceptance](../requirements-and-acceptance/guide.md)).
- When you disagree with an authorized instruction, state the specific consequence and
  continue within the applicable constraints. Do not reopen an unchanged preference dispute;
  do surface new material evidence or an action outside the granted authority.
- Represent uncertainty at the level you actually have it. "I could not run the integration
  tests — no container runtime available — so the mapping is unverified" is worth more than a
  summary that omits it ([Agent discipline](../coding-agent-discipline/guide.md)).

## Source

- [Google Engineering Practices: Handling pushback](https://google.github.io/eng-practices/review/reviewer/pushback.html): reconsider a recommendation when the reply is correct, and explain remaining disagreement in a way that shows the reply was understood. The question example applies that reasoning to engineering communication; [Code review](../code-review/guide.md) procedures remain with [Code review](../code-review/guide.md).
