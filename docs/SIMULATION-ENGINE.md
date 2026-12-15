# Simulation engine

Each run binds a canonical graph snapshot to model parameters, a seed, and a versioned update rule. A run started from a saved graph records its project ID and revision. A run started from a draft records the graph and its SHA-256 digest. Graph edits after the run starts have no effect on its snapshots.

## Time, events, and reproducibility

A step-mode transition advances time by one model tick. Its updates read from the previous snapshot and take effect together. Event mode takes the earliest scheduled event, breaking ties by insertion order. Each event sees the state left by earlier events. A snapshot contains node state, metrics, and the pending event schedule. Time is measured in model units.

The engine derives the random stream for each transition from a versioned SHA-256 digest of the run seed and transition index. The engine initializes a separate Python `Random` instance from that digest. This makes resumed execution independent of how many other runs use the worker and how often the worker checkpoints. Reproducibility uses the recorded Python and engine versions. [Python random streams](https://docs.python.org/3.14/library/random.html#notes-on-reproducibility)

## Reference process

The token walk starts with all integer tokens on the chosen source node. The neighbors of each node are the distinct outward endpoints of its edges, including any loop. Undirected links can be followed in either direction. The reference process samples neighbors uniformly and ignores weight magnitudes.

- In step mode, each initially occupied node with a neighbor sends one token along a sampled link. Simultaneous updates subtract and add those tokens in the same transition.
- In event mode, the next event selects one occupied node with an outgoing neighbor, then moves one token. The next event is scheduled one model unit later. An empty set of eligible nodes ends the run.
- The sum of tokens stays constant, every node count stays nonnegative, and an isolated initial node keeps its tokens. Metrics record total tokens, occupied nodes, and tokens moved in the current transition.

## Workbench and recovery

Open **Simulate** on a saved graph or draft. Choose a source, 1–10,000 tokens, a nonnegative seed up to 2,147,483,647 and a transition limit. **Start paused** saves the initial state for inspection before the worker begins. A run with an empty initial event agenda finishes immediately. Filters do not affect the simulation. The canvas and node table display the stored graph and counts. Return to setup or close the panel to recover the current editing view.

**Pause job** stops computation after the last committed frame. **Resume job** requeues that checkpoint. **Cancel job** is terminal and retains the partial results. The playback controls only move through stored frames. Reopen any run from **Saved runs** even after restarting the API. Closing a panel or browser leaves queued and running jobs intact. A library backup includes all runs and graph snapshots.

A run supports up to 500 nodes, 4,000 links and 1,000 transitions, with a total limit of 200,000 node snapshots including the initial state. The event agenda holds up to 128 events. At most 32 jobs can be queued or running together. A single local worker owns the active job per SQLite library. Paused and terminal runs occupy disk space until the library is removed.

SQLite schema 3 adds the job queue and playback frames. The worker gathers up to 16 frames per checkpoint and stops gathering after a transition reaches the 50 ms time budget. Each transaction saves every frame in the batch together with progress, the output checksum and the worker lease. An interrupted batch can be recomputed from its previous checkpoint. Every append checks the current claim. A clean shutdown returns the current job to the queue. After an abrupt shutdown, another worker can reclaim a job when its 15-second lease expires. Recovery checks the Python, engine and random stream versions and the graph and settings digests before advancing. A version mismatch stops that run and keeps the existing frames.

The parameters digest covers the UTF-8 JSON serialization of the complete validated settings including defaults. The output digest begins with an empty string. For each frame starting at zero, compute the SHA-256 hex digest of the stored UTF-8 frame JSON, then hash the concatenation of the previous output hex string and the frame hex digest. Both digests use lowercase hexadecimal. A matching output digest compares the full sequence under the recorded engine and environment.

## Local API

- `POST /api/simulations` accepts settings and either an inline graph or a project ID and revision. The optional `start_paused` flag defaults to false.
- `GET /api/simulations` returns the latest summaries with offset and limit pagination.
- `GET /api/simulations/{id}` includes the graph. Use `/status` for progress alone or `/frames?start=0&limit=50` for ordered frames, up to 100 per request.
- `POST /api/simulations/{id}/actions/{action}` accepts `pause`, `resume` and `cancel`.
