# Attention: Forward Deployed Engineer (March 2026 to present)

## About Attention
Attention is an AI-native sales platform. It captures sales conversations and activity across meetings, calls, emails, and the CRM, then uses AI agents to take busywork off sales reps: follow-ups, next steps, CRM updates, coaching scorecards, pipeline insights, and forecasting. It integrates with tools like Zoom, Google Meet, Gmail, Outlook, Slack, Salesforce, and HubSpot. Irfan joined Attention in March 2026 as a Forward Deployed Engineer.

## What a Forward Deployed Engineer does at Attention
Irfan works closely with customers to get them onboarded onto the platform and to understand where the product falls short for them. Along the way he captures platform gaps and friction points, and he fixes many of them himself by opening pull requests directly against the codebase. He also works on the forecasting feature, a newer product that's part of Attention's upsell motion. For forecasting, he works with interested pilot customers to gather requirements, does market research, and builds the feature from the ground up.

## How a customer implementation runs, from handoff to live
A typical implementation starts with a handoff: the account executive brings in a Forward Deployed Engineer as a partner, along with an understanding of the customer's main pain points. The kickoff covers a high-level introduction to the platform and the initial setup, which mostly means connecting the customer's CRM (Salesforce or HubSpot) and setting up users. It also covers the main configuration to build out: which CRM fields Attention should populate, any custom agentic workflows or custom logic, and the sales scorecards the customer already uses.

## Customers and scale
Irfan mainly works with growth-stage and early-stage startups, many of them AI-native companies looking to use AI to change how their sales teams operate. Attention is also moving into larger enterprise customers and bigger sales motions. Most of his accounts are six-figure contracts that need a lot of enablement: taking a customer from zero to one, then expanding by adding seats and driving adoption. He has worked with more than thirty customer accounts in total, including fifteen-plus mid-to-large enterprise customers.

## Example workflow: automated sales handoff reports
One customer wanted a written report generated automatically whenever a sales development rep booked a meeting, so the account executive taking over the deal had all the details. Irfan built workflows like this for several handoff points: from sales development rep to account executive, and from account executive to customer success manager. The result was less information lost during handoffs and less manual work for the team.

## Example workflow: automatic CRM updates for CRM hygiene
Another common workflow keeps the CRM clean without reps having to update it after every call. Irfan built workflows that look across all the conversations on a specific deal and then update every field related to that deal in the CRM. Reps no longer have to do that data entry after calls and can focus on selling.

## Eval-driven development for sales scorecards
For sales coaching scorecards, Irfan works with the customer to build evaluation sets: real examples with the scores the customer expects. He then tests different scorecard prompts against that set to see whether the AI's scores match the expected ones, and lets the eval results drive how the prompts evolve. He runs this extensive eval testing with Claude, using a multi-agent orchestration setup.

## Guardrails
Guardrails in his workflows include removing personally identifiable information from notes where necessary.

## Prompt and context engineering
Much of Irfan's prompt engineering work is tuning how the AI generates CRM fields, both the values pushed into the CRM and the inputs used by more complex agentic workflows. He also develops prompts for more complicated report analysis.

## Models and tooling
The AI work Irfan does at Attention is primarily built on Claude, Anthropic's family of models.

## Salesforce and HubSpot integrations: custom deal routing
One of the harder integration problems was custom routing of CRM updates. Customers set up Salesforce in their own way, with different pipelines and criteria, so updates have to land on the right deal. Irfan built custom mapping logic that routes each update to the correct deal based on criteria such as which pipeline a deal is in, or whether a specific CRM field is populated, and built the workflow logic around it.

## Revenue signals where reps already work
Attention surfaces revenue signals from conversations, such as potential churn risk or a competitor being mentioned. Irfan built notifications that deliver these signals wherever reps already work, such as Slack channels, Microsoft Teams, or email, so the team knows what's happening on a deal and where the information came from.

## Product lead for revenue forecasting
As product lead, Irfan was responsible for revamping the forecasting feature. He studied the main pain points with the first version: what worked, what didn't, and what customers wanted. He talked directly with customers to understand what they were trying to get out of forecasting, and wrote the requirements for version two from the ground up. The result was a working forecasting feature that addressed the main pain points and that Attention could sell to existing customers, including ones using established forecasting tools.

## Scoping decisions: pushing back to ship a usable version
While building forecasting version two, some customers asked for more advanced, company-specific features, such as organizing forecasts by pipeline and more granular filtering. Irfan pushed back on those for the first release. The priority was a usable core feature the team could confidently build on and get traction with quickly. The goal was to fail fast and move quickly.

## Contributions to the codebase
Irfan's code contributions are mostly user-interface updates, plus backend work on CRM matching. The one he's most proud of is the AI functionality in the forecasting tool: it tells users whether their forecast is up to date, based on their recent conversations and the data in their CRM. For example, if a rep's conversations point to a deal closing next month but the forecast says next week, the rep is alerted to update it.

## Biggest win at Attention
Irfan's biggest win so far was building out the forecasting tool, which helped close a major enterprise deal.

## Why Irfan moved from Veeva to Attention
Irfan moved to Attention to go deeper into AI, and specifically to work at an early-stage startup. He wanted to see how startups move and operate, to take on more autonomy and responsibility for the product, and to help shape the function.
