# Designing multi-agent systems in 2026 — Part 3

> "I'm tired, but I want to dance."

Do you remember the request we started with? In the [first part](/blog/en/designing-multi-agent-systems-in-2026-part-1/), we gave it to an agent with five tools. In the [second](/blog/en/designing-multi-agent-systems-in-2026-part-2/), we distributed the workload and added some checks between the request and the playlist.

Now, imagine the system has already searched for the tracks, composed the playlist, and called Spotify. The request times out just as we are waiting for the response. What do we do—call the API again? If the first request actually succeeded, we risk creating two playlists. If we stop, we might leave the user without the playlist they asked for.

This is where I would start again. That timeout forces us to understand what the system knows about the work already done, where it can check the result, and who has the permission to retry.

## If the process stops, where do I resume?

Let’s take a step back. We already have three catalog searches and a list of tracks to propose. If the process is interrupted at this point, re-running the searches costs time and might produce different candidates. We can save the list, along with enough information to know what the next step is.

The **checkpoint** is that saved state. In our case, I would include the user's constraints, a reference to the track list, and what remains to be done. The list is a persistent **artifact**. Whoever resumes the work can open it and use it directly. If we are still waiting for a response from the user, I also save the question in the checkpoint, so that upon restart, the system knows it needs to wait.

```mermaid
flowchart LR
    S1[Searches complete] --> C[Save checkpoint]
    C --> M[(Request and next step)]
    C --> A[(Candidate track list)]
    M --> S2[Resume from selection]
    A --> S2
    S2 --> V[Verify proposal]
    V --> C2[Save verified proposal]
```

```python
# Pseudocode for the checkpoint after searching
checkpoint_store.save(Checkpoint(
    request_id=request.id,
    goal=request.goal,
    constraints=request.constraints,
    completed_steps=["plan", "search", "aggregate"],
    pending_steps=["curate", "verify", "create"],
    decisions=state.key_decisions,
    artifact_refs={"candidates": candidates.id},
    failure_log=state.failure_log,
    pending_human_requests=state.pending_human_requests,
))
```

There is also a problem that can arise even if the process doesn't stop. After many attempts, the conversation contains discarded searches, tool responses, and instructions the user has already moved past. What is still worth passing to the model?

- With **compaction**, we summarize previous steps and continue the session. We gain space, at the risk of the summary losing a detail.
- With a **context reset**, we start over from a clean context. We pass it an explicit prompt with the still-valid constraints and references to the artifacts. Preparing that prompt requires work, but it allows us to choose what to carry forward.

The checkpoint tells us where to resume work. With compaction and reset, we choose what the model will read when it restarts. If the user has excluded an artist, I would keep that constraint in the request state. Relying on a summary means hoping it survived. [Anthropic — Context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents), [LangGraph — Persistence](https://docs.langchain.com/oss/python/langgraph/persistence)

## Who keeps the work running?

Up to this point, it’s easy to say "the agent will do it." But if the process crashes, someone must have written the checkpoint beforehand. And if an agent only needs to search for tracks, someone must decide which calls it is allowed to make. These responsibilities lie in the software that runs around the model. This is what we call the **harness**.

To be clear, in our example, it is used to provide the model with the request context, execute authorized calls, record results, and resume after an interruption. It is also where I would set the limit on retries. That limit must also apply when the model suggests trying again.

```mermaid
flowchart TB
    U[Request and constraints] --> H[Harness]
    H --> M[Model and agents]
    H --> T[Tool calls]
    H --> C[Context passed to model]
    H --> R[Retry and resume]
    H --> E[Trace, test, and eval]
    H --> S[State and session]
    H --> X[Execution environments]
```

Anthropic, in presenting Managed Agents, separates three things that easily end up together in a prototype.

- The **session** maintains events in an *append-only* log, to which new events are added as work progresses.
- The **harness** executes the loop that passes the context to the model and routes requests to the tools.
- The **sandbox** is the isolated environment where tasks that require it run, such as code that reads files or invokes processes.

Separating these components allows, for example, replacing the execution environment while preserving the session. Multiple sessions can also have their own environments without needing to duplicate orchestration for each one. For our example, we simply need to ask where the state and permissions reside. If we add isolated environments or a separate execution service, there must be a security, recovery, or scalability issue that justifies that effort. [Anthropic — Managed Agents](https://www.anthropic.com/engineering/managed-agents), [OpenAI — The next evolution of the Agents SDK](https://openai.com/index/the-next-evolution-of-the-agents-sdk/)

In OpenAI’s account of working with Codex, agents can consult logs and metrics and use tests to verify results. That capability exists because someone prepared the environment. In the Anthropic case regarding long-running applications, planners, generators, and evaluators exchange files and work with explicit contracts. When a more capable model makes splitting tasks into sprints unnecessary, the author removes it. It is a good reminder if we are about to add another step to our playlist. [OpenAI — Harness engineering](https://openai.com/index/harness-engineering/), [Anthropic — Harness design for long-running apps](https://www.anthropic.com/engineering/harness-design-long-running-apps), [Anthropic — Building effective agents](https://www.anthropic.com/engineering/building-effective-agents)

## Am I calling a tool or another agent?

Suppose a scout needs to query the catalog. A function that accepts a query and returns the tracks is sufficient. If we want to expose that capability as a tool via a shared protocol, we can use **MCP**. The relationship is between the agent and the tool or resource to which we grant access. [MCP Specification](https://modelcontextprotocol.io/specification/2026-07-28)

Imagine instead that music selection is managed by another team. That team has its own agentic service. We entrust them with a request, they execute it with their tools, and we receive the result. Here, it would make sense to evaluate **A2A**, which is used to enable communication between independent agentic services. [A2A Specification](https://a2a-protocol.org/latest/)

```mermaid
flowchart LR
    A[Playlist agent] <-->|MCP| T[Catalog search tool]
    A <-->|A2A| B[Music selection agentic service]
```

In our project, the scouts and the curator are still part of the same system. We can orchestrate them within the same process. I would introduce A2A if we needed to collaborate with an autonomous service and keep the responsibility for it with the team that manages it. That team can maintain its own framework, tools, and memory. We only need to agree on the boundaries of the request and the result. [A2A Specification](https://a2a-protocol.org/latest/)

## When a decision becomes a graph arc

Let’s take two decisions we already have available. If the profile indicates that clarification is needed, we ask the user. If there are enough results from the searches, we can pass them to the curator. In both cases, the branch depends on a state that the program can read. We can write the transitions in code and leave the model to handle interpreting the mood, planning the searches, and choosing the tracks.

```mermaid
flowchart TD
    U[«I'm tired, but I want to dance»] --> M[Interpret mood]
    M --> G{Clarification needed?}
    G -->|yes| C[Save question and wait]
    C -->|user response| M
    G -->|no| P[Plan queries]
    P --> S1[Electronic search]
    P --> S2[Indie dance search]
    P --> S3[Funk search]
    S1 --> A[Collect results from the three searches]
    S2 --> A
    S3 --> A
    A --> N{At least two valid results?}
    N -->|yes| CU[Pass candidates to curator]
    N -->|no| F[Report insufficient results]
```

I have three queries that I can launch in parallel and a point where I gather the results. This is the *fan-out* and *fan-in*. Here, «at least two» is the threshold I chose for the example. The collection node waits for the searches to finish or exhaust their attempts before deciding whether to proceed.

This leads us to a **graph**. Nodes represent the work to be done, and the connections dictate where to go once that work is finished. A node can be an agent, a function, or a request to the user. Explicit transitions allow us to test branches, resume from a checkpoint, and close the loop when attempts are exhausted. The Microsoft Agent Framework and LangGraph demonstrate how to represent these steps, including interruptions and resumption. [Microsoft — Workflows](https://learn.microsoft.com/en-us/agent-framework/workflows/), [LangGraph — Subgraphs](https://docs.langchain.com/oss/python/langgraph/use-subgraphs), [LangGraph — Persistence](https://docs.langchain.com/oss/python/langgraph/persistence), [LangGraph — Interrupts](https://docs.langchain.com/oss/python/langgraph/interrupts)

When I design an agentic node, I ask myself what tool it needs to complete the task. When I design the orchestration, however, I ask which node is executable given the current state. For example, an unanswered question makes resuming the dialogue executable as soon as a message arrives. The search planner comes into play once the request is ready.

## How does the work flow, from request to playlist?

Now we can add the track selection, verification, and writing steps that caused the initial problem.

```mermaid
flowchart TD
    U[User request] --> MI[Interpret mood]
    MI --> G{Clarification needed?}
    G -->|yes| CL[Ask and wait]
    CL -->|new response| MI
    G -->|no| SP[Plan searches]
    SP --> S1[Read-only scout 1]
    SP --> S2[Read-only scout 2]
    SP --> S3[Read-only scout 3]
    S1 --> A{At least two successful searches?}
    S2 --> A
    S3 --> A
    A -->|no| F[Report failure]
    A -->|yes| ART[(Save candidate tracks)]
    ART --> CU[Compose proposal]
    CU --> HC{Passes code checks?}
    HC -->|no| R{Revision remaining?}
    HC -->|yes| SE{Does playlist match mood?}
    SE -->|no| R
    R -->|yes| CU
    R -->|no| F
    SE -->|yes| API[Create playlist with operation ID]
    API -->|outcome confirmed| OUT([Return result])
    API -->|timeout or uncertain outcome| E[Check status on Spotify]
    E -->|playlist found| OUT
    E -->|outcome still uncertain| Z[Report unconfirmed outcome]

    classDef agent fill:#1B64F5,stroke:#1B64F5,color:#fff;
    classDef code fill:#F4E3B2,stroke:#C8902B,color:#5A4405;
    classDef artifact fill:#ECEFF2,stroke:#818282,color:#0D1F2E;
    classDef risk fill:#D7342B,stroke:#D7342B,color:#fff;
    class MI,CL,SP,S1,S2,S3,CU,SE agent;
    class G,A,HC,R,E code;
    class ART artifact;
    class API risk;
```

The scouts search in parallel if the queries are independent and have read-only access. The curator is the only one that writes the proposal. Afterward, it passes two checks. The code can count tracks and identify duplicates, while the evaluator judges whether the collection matches the mood. If either check fails, we perform at most one revision. Only the final step has permission to create the playlist on Spotify. The scouts can query the catalog with read-only credentials, and if I run them in a sandbox, I can also limit the services they connect to. Access follows the work assigned to the component. This is the most direct way to reduce the damage an error can cause. [Anthropic — Evals for agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents), [Anthropic — Containment](https://www.anthropic.com/engineering/how-we-contain-claude)

### How it might look in code

```python
# Pseudocode of the proposed architecture
async def build_playlist(user_request: str, operation_id: str):
    profile = await mood_interpreter.run(user_request)
    if profile.needs_clarification:
        return await clarifier.run(profile)

    request = PlaylistRequest.from_profile(profile)
    plan = await search_planner.run(request)
    results = await gather_with_policy(
        tasks=[scout.run(task) for task in plan.independent_tasks],
        minimum_successes=2,
        retry_budget=1,
    )
    candidates = persist(aggregate(results))

    feedback = None
    for _ in range(2):
        proposal = await curator.run(
            request=request,
            candidates=candidates,
            feedback=feedback,
        )
        checks = hard_checks(proposal, request)
        if not checks.passed:
            feedback = checks.to_feedback()
            continue

        verdict = await evaluator.run(proposal, request)
        if verdict.passed:
            return await create_playlist_idempotently(
                proposal, operation_id=operation_id
            )
        feedback = verdict.rationale

    raise VerificationFailed()
```

In the lesson code, we implemented the agent with five tools and *structured routing*. The graph and the code above represent the design we built throughout this series.

Let’s return to the timeout issue. To retry, the component performing the write operation must recognize the operation itself. If the API does not offer idempotency guarantees, the key in our database alone is not enough to prevent duplicates. After an uncertain response, you must verify whether the playlist has already been created before sending another request. This is where we need proof from the environment. An agent’s log entry tells us what it believes happened. The result of the call or the actual existence of the playlist gives us something to verify. In testing, I would try at least three scenarios: the API responds successfully, the request fails before creating the playlist, or Spotify creates the playlist but the response never arrives. It is the same timeout seen by the client, but with different outcomes to manage. [Anthropic — Evals for agents, transcript and outcome](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)

## Questions I would ask before adding an agent

I would revisit the questions from the first part, applying them to the system we just designed.

- **Who decides the next step?** Reading a boolean is a job for code. When the step requires a judgment call based on context, a *supervisor* makes sense. If the entity leading the interaction changes, we are talking about a *handoff*.
- **What needs to be passed to the next component?** The scout needs the query and search constraints. The curator needs the list of candidates. I decide what to put into the typed state, which details to keep local, and what to return as a summary or a reference to an artifact. For a *handoff*, I write an entry contract containing the information necessary to proceed.
- **Can the work be divided?** Three independent searches can start simultaneously. As soon as multiple components need to write to the same place, you must decide who owns that write operation.
- **How do I know it worked?** I decide what to check in the code, where a semantic judgment is needed, and which environment state serves as proof. I also measure how many attempts were required.
- **What do I do when it stops?** I choose where to save the state, which actions I can repeat without duplication, when to use an alternative, when to ask a human for help, and when to stop. To know if the rules are working, I must be able to reconstruct the sequence starting from logs, traces, and saved state.

To choose how much to delegate to the model, I would go back to a simple diagram. The first question is how much of the path we already know. If we have a field in the state that determines the branch, we can write a router. When the next step depends on a judgment of an intermediate result, the supervisor needs more autonomy.

```mermaid
flowchart LR
    P[Problem] --> Q1{Do we know the path in advance?}
    Q1 -->|yes| W[Workflow]
    Q1 -->|no| Q2{Does the state contain the decision?}
    Q2 -->|yes| R[Router and graph]
    Q2 -->|no| S[Supervisor]
    S --> Q3{Does the lead change?}
    Q3 -->|yes| H[Handoff]
    Q3 -->|no| D[Task delegation]
```

Finally, if I change the model or change the tools and the way the harness calls them, I re-run the evals on the system I will actually use. With the same model, I can get different results by changing the prompt, context, or permissions. A review phase that corrected many errors yesterday might add almost nothing but latency today. To understand if it is still worth the cost, I look at both the outcome and the trace. The outcome tells me if the playlist exists and meets the request. The trace tells me how much work was required, where we retried, and whether all steps respected the permissions. [OpenAI Agents SDK — Agent orchestration](https://openai.github.io/openai-agents-python/multi_agent/), [Simon Willison — Subagents](https://simonwillison.net/guides/agentic-engineering-patterns/subagents/), [Anthropic — Evals for agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)

If I had to build this playlist today, I would still start with the same agent with five tools. I would have it run a few tests, including the one where Spotify responds too late. Then, I would look at what I am missing to trust the result. Perhaps it is a second agent that knows how to better interpret the request. After that timeout, the first thing I would want to know is whether the playlist already exists.

## Sources and reading notes

- [Anthropic — Building effective agents](https://www.anthropic.com/engineering/building-effective-agents). A 2024 guide to routing, chaining, parallelization, orchestrator-workers, and evaluator-optimizer patterns, with a recommendation to start with the simplest solution.
- [Anthropic — Demystifying evals for AI agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents). Definitions of tasks, trials, graders, transcripts, outcomes, and evaluation harnesses.
- [Anthropic — Harness design for long-running application development](https://www.anthropic.com/engineering/harness-design-long-running-apps). Covers planners, generators, evaluators, and the trade-offs between cost and duration for long-running tasks.
- [Anthropic — Scaling Managed Agents](https://www.anthropic.com/engineering/managed-agents). Separation between sessions, harnesses, sandboxes, and execution environments.
- [Anthropic — How we contain Claude across products](https://www.anthropic.com/engineering/how-we-contain-claude). Containment, permissions, and blast radius reduction.
- [Anthropic — Building a C compiler with a team of parallel Claudes](https://www.anthropic.com/engineering/building-c-compiler). An experiment involving sixteen agents, a shared environment, and parallel coordination.
- [Anthropic — Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents). Context management, compaction, memory, and subagents.
- [OpenAI — Harness engineering](https://openai.com/index/harness-engineering/). Harnesses, testing, observability, and isolated environments for Codex agents.
- [OpenAI — The next evolution of the Agents SDK](https://openai.com/index/the-next-evolution-of-the-agents-sdk/). Evolution of the SDK, sandboxing, and the separation between harnesses and compute.
- [OpenAI Agents SDK — Agent orchestration](https://openai.github.io/openai-agents-python/multi_agent/). Differences between LLM-based and code-based orchestration, agents as tools, and handoffs.
- [OpenAI Agents SDK — Handoffs](https://openai.github.io/openai-agents-python/handoffs/). Configuration, inputs, and handoff filters.
- [Microsoft Agent Framework — Workflows](https://learn.microsoft.com/en-us/agent-framework/workflows/). Functional or graph-based workflows, agents as executors, sequential/concurrent orchestrations, checkpoints, and HITL.
- [Microsoft Agent Framework — Human in the loop](https://learn.microsoft.com/en-us/agent-framework/workflows/human-in-the-loop). Suspendable requests, approvals, and workflow resumption.
- [LangChain — Handoffs](https://docs.langchain.com/oss/python/langchain/multi-agent/handoffs). State-driven transitions; in subgraphs, transferred context must be chosen explicitly.
- [LangGraph — Use subgraphs](https://docs.langchain.com/oss/python/langgraph/use-subgraphs). Subgraph inputs, outputs, and state.
- [LangGraph — Persistence](https://docs.langchain.com/oss/python/langgraph/persistence). State persistence and checkpoints.
- [LangGraph — Interrupts](https://docs.langchain.com/oss/python/langgraph/interrupts). Controlled interruptions and graph resumption.
- [Model Context Protocol — Specification](https://modelcontextprotocol.io/specification/2026-07-28). A protocol for connecting agents to tools, data, and resources.
- [A2A Protocol — Specification](https://a2a-protocol.org/latest/). Interoperability and communication between independent agents without requiring shared memory, tools, or proprietary logic.
- [Simon Willison — Subagents](https://simonwillison.net/guides/agentic-engineering-patterns/subagents/). Practical experience with context isolation and parallelism.
- [Hamel Husain — Evals Skills for Coding Agents](https://hamelhusain.substack.com/p/evals-skills-for-coding-agents). Error taxonomies, traces, and evaluators calibrated with human judgment.
- [Jason Liu — Why Cognition does not use multi-agent systems](https://jxnl.co/writing/2025/09/11/why-cognition-does-not-use-multi-agent-systems/). A practical critique of context loss in multi-agent systems.

### Other useful reading

- [OpenAI — Symphony](https://openai.com/index/open-source-codex-orchestration-symphony/). Open-source specification for Codex orchestration.
- [Anthropic — AI Organizations](https://alignment.anthropic.com/2026/ai-organizations/). Research on the effectiveness and alignment of agent organizations.
- [OpenAI Agents SDK — Tracing](https://openai.github.io/openai-agents-python/tracing/). Execution tracing and observability.
- [LangChain — Multi-agent patterns](https://docs.langchain.com/oss/python/langchain/multi-agent/index). Overview of multi-agent patterns supported by the framework.