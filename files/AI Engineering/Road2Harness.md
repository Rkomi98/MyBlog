# Progettare sistemi multiagentici nel 2026 — Parte 3

> «Sono stanco, ma voglio ballare.»

Vi ricordate la richiesta con cui siamo partiti? Nella [prima parte](/blog/it/progettare-sistemi-multiagentici-nel-2026-parte-1/) l’abbiamo data a un agente con cinque strumenti. Nella [seconda](/blog/it/progettare-sistemi-multiagentici-nel-2026-parte-2/) abbiamo distribuito il lavoro e messo qualche controllo tra la richiesta e la playlist.

Adesso immaginiamo che il sistema abbia già cercato i brani, composto la playlist e chiamato Spotify. La richiesta va in timeout proprio mentre aspettiamo la risposta. Che facciamo, richiamiamo l’API? Se la prima richiesta è andata a buon fine, rischiamo di creare due playlist. Se invece ci fermiamo, potremmo lasciare l’utente senza quella che ci ha chiesto.

È da qui che ripartirei. Quel timeout ci obbliga a capire cosa sa il sistema del lavoro già fatto, dove può controllare il risultato e chi ha il permesso di riprovarci.

## Se il processo si ferma, da dove riparto?

Facciamo un passo indietro. Abbiamo già tre ricerche nel catalogo e un elenco di brani da proporre. Se il processo si interrompe a questo punto, rifare le ricerche costa tempo e potrebbe produrre candidati diversi. Possiamo salvare l’elenco, insieme a quanto basta per sapere qual è il prossimo passo.

Il **checkpoint** è quello stato salvato. Nel nostro caso ci metterei i vincoli dell’utente, il riferimento all’elenco dei brani e ciò che resta da fare. L’elenco è un **artefatto** persistente. Chi riprende il lavoro può aprirlo e usarlo direttamente. Se stiamo ancora aspettando una risposta dall’utente, nel checkpoint salvo anche la domanda, così al riavvio il sistema sa che deve aspettare.

```mermaid
flowchart LR
    S1[Le ricerche sono finite] --> C[Salva il checkpoint]
    C --> M[(Richiesta e prossimo passo)]
    C --> A[(Lista dei brani candidati)]
    M --> S2[Riprendi dalla selezione]
    A --> S2
    S2 --> V[Verifica la proposta]
    V --> C2[Salva la proposta verificata]
```

```python
# Pseudocodice del checkpoint dopo la ricerca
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

C’è poi un problema che può presentarsi anche se il processo non si ferma. Dopo molti tentativi, nella conversazione ci sono ricerche scartate, risposte dei tool e indicazioni che l’utente ha già superato. Che cosa vale ancora la pena passare al modello?

- Con la **compaction** riassumiamo i passaggi precedenti e continuiamo la sessione. Guadagniamo spazio, con il rischio che il riassunto perda un dettaglio.
- Con un **context reset** ripartiamo da un contesto pulito. Gli passiamo una consegna esplicita con i vincoli ancora validi e i riferimenti agli artefatti. Preparare quella consegna richiede lavoro, ma ci permette di scegliere cosa portare avanti.

Il checkpoint dice dove riprendere il lavoro. Con compaction e reset scegliamo che cosa leggerà il modello quando riparte. Se l’utente ha escluso un artista, terrei quel vincolo nello stato della richiesta. Affidarlo a un riassunto significa dover sperare che sia sopravvissuto. [Anthropic — Context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents), [LangGraph — Persistence](https://docs.langchain.com/oss/python/langgraph/persistence)

## Chi tiene in piedi il lavoro?

Fin qui è facile dire «lo farà l’agente». Ma se il processo cade, qualcuno deve aver scritto il checkpoint prima. E se un agente deve solo cercare brani, qualcuno deve decidere quali chiamate gli sono consentite. Queste responsabilità stanno nel software che gira attorno al modello. È ciò che qui chiamiamo **harness**.

Per capirci, nel nostro esempio serve a dare al modello il contesto della richiesta, eseguire le chiamate autorizzate, registrare i risultati e riprendere dopo un’interruzione. È anche dove metterei il limite ai tentativi. Quel limite deve valere pure quando il modello propone di provare ancora.

```mermaid
flowchart TB
    U[Richiesta e vincoli] --> H[Harness]
    H --> M[Modello e agenti]
    H --> T[Chiamate ai tool]
    H --> C[Contesto passato al modello]
    H --> R[Retry e ripresa]
    H --> E[Trace, test ed eval]
    H --> S[Stato e sessione]
    H --> X[Ambienti di esecuzione]
```

Anthropic, presentando Managed Agents, separa tre cose che in un prototipo finiscono facilmente insieme.

- La **sessione** conserva gli eventi in un log *append-only*, a cui si aggiungono nuovi eventi man mano che il lavoro procede.
- L’**harness** esegue il ciclo che passa il contesto al modello e instrada le richieste agli strumenti.
- La **sandbox** è l’ambiente isolato in cui gira il lavoro che ne ha bisogno, per esempio codice che legge file o invoca processi.

Separarle permette, per esempio, di sostituire l’ambiente di esecuzione conservando la sessione. Più sessioni possono anche avere ambienti propri senza dover duplicare l’orchestrazione per ciascuna. Per il nostro esempio basta chiedersi dove vivono lo stato e le autorizzazioni. Se aggiungiamo ambienti isolati o un servizio di esecuzione separato, ci deve essere un problema di sicurezza, ripresa o scalabilità che giustifichi quel lavoro. [Anthropic — Managed Agents](https://www.anthropic.com/engineering/managed-agents), [OpenAI — Evoluzione dell’Agents SDK](https://openai.com/index/the-next-evolution-of-the-agents-sdk/)

Nel racconto di OpenAI sul lavoro con Codex, gli agenti possono consultare log e metriche e usare i test per controllare il risultato. Quella possibilità esiste perché qualcuno ha predisposto l’ambiente. Nel caso Anthropic sulle applicazioni lunghe, planner, generator ed evaluator si scambiano file e lavorano con contratti espliciti. Quando un modello più capace rende superflua la suddivisione in sprint, l’autore la toglie. È un buon promemoria se stiamo per aggiungere un altro passaggio alla nostra playlist. [OpenAI — Harness engineering](https://openai.com/index/harness-engineering/), [Anthropic — Harness per applicazioni di lunga durata](https://www.anthropic.com/engineering/harness-design-long-running-apps), [Anthropic — Building effective agents](https://www.anthropic.com/engineering/building-effective-agents)

## Sto chiamando uno strumento o un altro agente?

Supponiamo che uno scout debba interrogare il catalogo. Gli basta una funzione che accetta una query e gli restituisce i brani. Se vogliamo esporre quella capacità come strumento tramite un protocollo condiviso, possiamo usare **MCP**. Il rapporto è tra l’agente e lo strumento o la risorsa a cui gli diamo accesso. [Specifica MCP](https://modelcontextprotocol.io/specification/2026-07-28)

Immaginiamo invece che la selezione musicale sia gestita da un altro team. Quel team ha un servizio agentico proprio. Gli affidiamo una richiesta, lui la esegue con i suoi strumenti e noi riceviamo il risultato. Qui avrebbe senso valutare **A2A**, che serve a far comunicare servizi agentici indipendenti. [Specifica A2A](https://a2a-protocol.org/latest/)

```mermaid
flowchart LR
    A[Agente della playlist] <-->|MCP| T[Strumento di ricerca nel catalogo]
    A <-->|A2A| B[Servizio agentico di selezione musicale]
```

Nel nostro progetto gli scout e il curator fanno ancora parte dello stesso sistema. Li possiamo orchestrare nello stesso processo. Introdurrei A2A se ci servisse collaborare con un servizio autonomo e mantenerne la responsabilità presso il team che lo gestisce. Quel team può conservare il proprio framework, i propri strumenti e la propria memoria. A noi serve concordare il confine della richiesta e del risultato. [Specifica A2A](https://a2a-protocol.org/latest/)

## Quando una decisione diventa un arco del grafo

Prendiamo due decisioni che abbiamo già a disposizione. Se il profilo indica che manca un chiarimento, chiediamo all’utente. Se ci sono abbastanza risultati dalle ricerche, possiamo passarli al curator. In entrambi i casi il ramo dipende da uno stato che il programma sa leggere. Possiamo scrivere le transizioni in codice e lasciare al modello il lavoro di interpretare il mood, pianificare le ricerche e scegliere i brani.

```mermaid
flowchart TD
    U[«Sono stanco, ma voglio ballare»] --> M[Interpreta il mood]
    M --> G{Serve un chiarimento?}
    G -->|sì| C[Salva la domanda e attendi]
    C -->|risposta dell’utente| M
    G -->|no| P[Pianifica le query]
    P --> S1[Ricerca elettronica]
    P --> S2[Ricerca indie dance]
    P --> S3[Ricerca funk]
    S1 --> A[Raccogli gli esiti delle tre ricerche]
    S2 --> A
    S3 --> A
    A --> N{Almeno due esiti validi?}
    N -->|sì| CU[Passa i candidati al curator]
    N -->|no| F[Segnala i risultati insufficienti]
```

Ho tre query che posso lanciare in parallelo e un punto in cui riunisco gli esiti. Sono il *fan-out* e il *fan-in*. Qui «almeno due» è la soglia che ho scelto per l’esempio. Il nodo di raccolta aspetta che le ricerche abbiano concluso o esaurito i tentativi prima di decidere se proseguire.

È così che arriviamo a un **grafo**. I nodi rappresentano il lavoro da fare e i collegamenti dicono dove andare quando quel lavoro è finito. Un nodo può essere un agente, una funzione o una richiesta all’utente. Le transizioni esplicite ci permettono di testare i rami, riprendere da un checkpoint e chiudere il ciclo quando finiscono i tentativi. Microsoft Agent Framework e LangGraph mostrano come rappresentare questi passaggi, comprese le interruzioni e la ripresa. [Microsoft — Workflows](https://learn.microsoft.com/en-us/agent-framework/workflows/), [LangGraph — Subgraphs](https://docs.langchain.com/oss/python/langgraph/use-subgraphs), [LangGraph — Persistence](https://docs.langchain.com/oss/python/langgraph/persistence), [LangGraph — Interrupts](https://docs.langchain.com/oss/python/langgraph/interrupts)

Quando progetto un nodo agentico, mi chiedo quale strumento gli serva per completare il compito. Quando progetto l’orchestrazione, mi chiedo invece quale nodo sia eseguibile dato lo stato. Per esempio, una domanda ancora senza risposta rende eseguibile la ripresa del dialogo appena arriva un messaggio. Il planner delle ricerche entra in gioco quando la richiesta è pronta.

## Come scorre il lavoro, dalla richiesta alla playlist?

Ora possiamo aggiungere la selezione dei brani, la verifica e la scrittura che ci ha dato il problema all’inizio.

```mermaid
flowchart TD
    U[Richiesta utente] --> MI[Interpreta il mood]
    MI --> G{Serve un chiarimento?}
    G -->|sì| CL[Chiedi e attendi]
    CL -->|nuova risposta| MI
    G -->|no| SP[Pianifica le ricerche]
    SP --> S1[Scout 1 in sola lettura]
    SP --> S2[Scout 2 in sola lettura]
    SP --> S3[Scout 3 in sola lettura]
    S1 --> A{Almeno due ricerche riuscite?}
    S2 --> A
    S3 --> A
    A -->|no| F[Segnala il fallimento]
    A -->|sì| ART[(Salva i brani candidati)]
    ART --> CU[Componi la proposta]
    CU --> HC{Supera i controlli in codice?}
    HC -->|no| R{Resta una revisione?}
    HC -->|sì| SE{La playlist rispetta il mood?}
    SE -->|no| R
    R -->|sì| CU
    R -->|no| F
    SE -->|sì| API[Crea la playlist con operation ID]
    API -->|esito confermato| OUT([Restituisci il risultato])
    API -->|timeout o esito incerto| E[Verifica lo stato su Spotify]
    E -->|playlist trovata| OUT
    E -->|esito ancora incerto| Z[Segnala esito non confermato]

    classDef agent fill:#1B64F5,stroke:#1B64F5,color:#fff;
    classDef code fill:#F4E3B2,stroke:#C8902B,color:#5A4405;
    classDef artifact fill:#ECEFF2,stroke:#818282,color:#0D1F2E;
    classDef risk fill:#D7342B,stroke:#D7342B,color:#fff;
    class MI,CL,SP,S1,S2,S3,CU,SE agent;
    class G,A,HC,R,E code;
    class ART artifact;
    class API risk;
```

Gli scout cercano in parallelo se le query sono indipendenti e hanno accesso in sola lettura. Il curator è l’unico che scrive la proposta. Dopo passano due controlli. Il codice può contare i brani e riconoscere i duplicati, mentre il valutatore giudica se l’insieme risponde al mood. Se uno dei due controlli fallisce, facciamo al massimo una revisione. Solo il passaggio finale ha il permesso di creare la playlist su Spotify. Gli scout possono interrogare il catalogo con credenziali di sola lettura e, se li eseguo in una sandbox, posso limitare anche i servizi a cui si connettono. L’accesso segue il lavoro assegnato al componente. È il modo più diretto di ridurre il danno che un errore può fare. [Anthropic — Evals per agenti](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents), [Anthropic — Containment](https://www.anthropic.com/engineering/how-we-contain-claude)

### Come potrebbe diventare codice

```python
# Pseudocodice dell'architettura proposta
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

Nel codice della lezione avevamo implementato l’agente con i cinque strumenti e lo *structured routing*. Il grafo e il codice qui sopra sono il disegno che abbiamo costruito nel corso della serie.

Torniamo al timeout. Per riprovare, il componente che scrive deve riconoscere la stessa operazione. Se l’API non offre una garanzia di idempotenza, la chiave nel nostro database da sola non esclude un doppione. Dopo una risposta incerta, prima di inviare un’altra richiesta bisogna accertare se la playlist è già stata creata. È qui che ci serve una prova nell’ambiente. Una frase dell’agente nel log ci racconta che cosa crede sia successo. Il risultato della chiamata o la playlist effettivamente creata ci danno qualcosa da verificare. Nei test proverei almeno tre casi. L’API risponde con successo, la richiesta fallisce prima di creare la playlist oppure Spotify crea la playlist e la risposta non arriva. Stesso timeout visto dal client, esiti diversi da gestire. [Anthropic — Evals per agenti, transcript e outcome](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)

## Le domande che farei prima di aggiungere un agente

Riprenderei le domande della prima parte portandole sul sistema che abbiamo appena disegnato.

- **Chi decide il passo successivo?** Leggere un booleano è lavoro per il codice. Quando il passo richiede giudizio sul contesto, ha senso un *supervisor*. Se a cambiare è chi conduce l’interazione, parliamo di *handoff*.
- **Che cosa deve passare al prossimo componente?** Allo scout servono la query e i vincoli della ricerca. Al curator serve la lista dei candidati. Decido cosa mettere nello stato tipizzato, quali dettagli lasciare locali e cosa restituire come riassunto o riferimento a un artefatto. Per un *handoff* scrivo un contratto di ingresso con le informazioni necessarie per proseguire.
- **Il lavoro si può dividere?** Tre ricerche indipendenti possono partire insieme. Appena più componenti devono scrivere nello stesso posto, bisogna decidere chi possiede quella scrittura.
- **Come so che ha funzionato?** Decido che cosa controllare nel codice, dove serve un giudizio semantico e quale stato dell’ambiente fa da prova. Misuro anche quanti tentativi sono serviti.
- **Che cosa faccio quando si ferma?** Scelgo dove salvare lo stato, quali azioni posso ripetere senza duplicarle, quando usare un’alternativa, quando chiedere aiuto a una persona e quando fermarmi. Per sapere se le regole funzionano, devo poter ricostruire la sequenza a partire da log, trace e stato salvato.

Per scegliere quanto delegare al modello, tornerei a un diagramma semplice. La prima domanda è quanta parte del percorso conosciamo già. Se abbiamo un campo nello stato che decide il ramo, possiamo scrivere un router. Quando il passo successivo dipende da un giudizio sul risultato intermedio, al supervisor serve più autonomia.

```mermaid
flowchart LR
    P[Problema] --> Q1{Conosciamo il percorso in anticipo?}
    Q1 -->|sì| W[Workflow]
    Q1 -->|no| Q2{Lo stato contiene la decisione?}
    Q2 -->|sì| R[Router e grafo]
    Q2 -->|no| S[Supervisor]
    S --> Q3{Cambia chi conduce il lavoro?}
    Q3 -->|sì| H[Handoff]
    Q3 -->|no| D[Delega di un compito]
```

Infine, se cambio modello oppure cambio gli strumenti e il modo in cui l’harness li chiama, rifaccio gli eval sul sistema che userò davvero. A parità di modello posso ottenere risultati diversi cambiando prompt, contesto o permessi. Una fase di revisione che ieri correggeva molti errori potrebbe oggi aggiungere quasi solo latenza. Per capire se vale ancora il costo, guardo sia l’esito sia la traccia. L’esito mi dice se la playlist c’è e rispetta la richiesta. La traccia mi dice quanto lavoro è servito, dove abbiamo riprovato e se tutti i passaggi hanno rispettato i permessi. [OpenAI Agents SDK — Agent orchestration](https://openai.github.io/openai-agents-python/multi_agent/), [Simon Willison — Subagents](https://simonwillison.net/guides/agentic-engineering-patterns/subagents/), [Anthropic — Evals per agenti](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)

Se oggi dovessi costruire questa playlist, partirei ancora dallo stesso agente con cinque tool. Gli farei fare qualche prova, compresa quella in cui Spotify risponde troppo tardi. Poi guarderei cosa mi manca per fidarmi del risultato. Magari è un secondo agente che sa interpretare meglio la richiesta. Dopo quel timeout, la prima cosa che vorrei è sapere se la playlist esiste già.

## Fonti e note di lettura

- [Anthropic — Building effective agents](https://www.anthropic.com/engineering/building-effective-agents). guida del 2024 ai pattern routing, chaining, parallelizzazione, orchestrator-workers ed evaluator-optimizer, con la raccomandazione di partire dalla soluzione più semplice.
- [Anthropic — Demystifying evals for AI agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents). definizioni di task, trial, grader, transcript, outcome ed evaluation harness.
- [Anthropic — Harness design for long-running application development](https://www.anthropic.com/engineering/harness-design-long-running-apps). planner, generator, evaluator e trade-off di costo e durata per task lunghi.
- [Anthropic — Scaling Managed Agents](https://www.anthropic.com/engineering/managed-agents). separazione fra sessione, harness, sandbox e ambienti di esecuzione.
- [Anthropic — How we contain Claude across products](https://www.anthropic.com/engineering/how-we-contain-claude). containment, permission e riduzione del blast radius.
- [Anthropic — Building a C compiler with a team of parallel Claudes](https://www.anthropic.com/engineering/building-c-compiler). esperimento con sedici agenti, ambiente condiviso e coordinamento del parallelismo.
- [Anthropic — Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents). gestione del contesto, compaction, memoria e subagent.
- [OpenAI — Harness engineering](https://openai.com/index/harness-engineering/). harness, test, osservabilità e ambienti isolati per agenti Codex.
- [OpenAI — The next evolution of the Agents SDK](https://openai.com/index/the-next-evolution-of-the-agents-sdk/). evoluzione dell’SDK, sandbox e separazione fra harness e compute.
- [OpenAI Agents SDK — Agent orchestration](https://openai.github.io/openai-agents-python/multi_agent/). differenza fra orchestrazione via LLM e via codice, agents as tools e handoff.
- [OpenAI Agents SDK — Handoffs](https://openai.github.io/openai-agents-python/handoffs/). configurazione, input e filtri degli handoff.
- [Microsoft Agent Framework — Workflows](https://learn.microsoft.com/en-us/agent-framework/workflows/). workflow funzionali o graph-based, agenti come executor, orchestrazioni sequenziali/concorrenti, checkpoint e HITL.
- [Microsoft Agent Framework — Human in the loop](https://learn.microsoft.com/en-us/agent-framework/workflows/human-in-the-loop). richieste sospendibili, approvazioni e ripristino del workflow.
- [LangChain — Handoffs](https://docs.langchain.com/oss/python/langchain/multi-agent/handoffs). transizioni guidate dallo stato; nei subgraph il contesto trasferito va scelto esplicitamente.
- [LangGraph — Use subgraphs](https://docs.langchain.com/oss/python/langgraph/use-subgraphs). input, output e stato dei subgraph.
- [LangGraph — Persistence](https://docs.langchain.com/oss/python/langgraph/persistence). persistenza dello stato e checkpoint.
- [LangGraph — Interrupts](https://docs.langchain.com/oss/python/langgraph/interrupts). interruzioni controllate e ripresa dei grafi.
- [Model Context Protocol — specifica](https://modelcontextprotocol.io/specification/2026-07-28). protocollo per collegare agenti a tool, dati e risorse.
- [A2A Protocol — specifica](https://a2a-protocol.org/latest/). interoperabilità e comunicazione fra agenti indipendenti, senza imporre la condivisione di memoria, strumenti o logica proprietaria.
- [Simon Willison — Subagents](https://simonwillison.net/guides/agentic-engineering-patterns/subagents/). esperienza pratica su isolamento del contesto e parallelismo.
- [Hamel Husain — Evals Skills for Coding Agents](https://hamelhusain.substack.com/p/evals-skills-for-coding-agents). tassonomie di errore, trace ed evaluator calibrati con giudizi umani.
- [Jason Liu — Why Cognition does not use multi-agent systems](https://jxnl.co/writing/2025/09/11/why-cognition-does-not-use-multi-agent-systems/). critica pratica al context loss nei sistemi multi-agent.

### Altre letture utili

- [OpenAI — Symphony](https://openai.com/index/open-source-codex-orchestration-symphony/). specifica open source per l’orchestrazione di Codex.
- [Anthropic — AI Organizations](https://alignment.anthropic.com/2026/ai-organizations/). ricerca su efficacia e allineamento delle organizzazioni di agenti.
- [OpenAI Agents SDK — Tracing](https://openai.github.io/openai-agents-python/tracing/). trace e osservabilità dell’esecuzione.
- [LangChain — Multi-agent patterns](https://docs.langchain.com/oss/python/langchain/multi-agent/index). panoramica dei pattern multi-agent supportati dal framework.
