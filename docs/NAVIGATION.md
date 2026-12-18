# Learning a route on a graph

Use **Graph ML → Navigation** to compare learned actions with uniform random moves and a shortest-path rule. This is a fixed teaching simulation. Neither scores nor learned actions predict outcomes on real networks. The exercise needs only the core installation.

## Decision process

The state is the current vertex and the number of moves left. Each episode begins at Start with eight moves. The action is a choice of adjacent vertex. The graph has two undirected routes, Start–Bridge–Goal and Start–A–C–D–Goal. An attempt from Bridge to Goal fails with probability p between 0 and 1. On failure return to Start and receive −4 points. All other moves cost one point and moving into Goal adds ten points, giving +9 on that step. Decrement the moves remaining after every attempt. Stop immediately at Goal or after eight moves. Return is the sum of rewards in points. There is no additional timeout charge. A successful two-step route earns eight points and the four-step detour earns six.

## Training

Use tabular [Q-learning by Watkins and Dayan](https://www.gatsby.ucl.ac.uk/~dayan/papers/cjch.pdf). Initialize all legal action values to zero. At each step choose uniformly with probability ε (0–1) and otherwise maximize the current estimate, resolving ties by ascending destination ID. Sample a transition, then update only the chosen entry with Q ← Q + 0.2 × (r + V′ − Q). The discount is one. V′ is zero at termination and otherwise the maximum legal next action value with one fewer move remaining. Record visits per state and action, including unvisited entries in the report. Train for 50–5000 episodes. Plot the mean return in consecutive blocks of at most 50 episodes. Exploratory training returns can differ from evaluation scores. Fixed learning rate and a finite budget give no guarantee of optimality.

## Evaluation

Choose different training and evaluation seeds, each an integer from 0 to 2147483647. Separate Python Random streams by phase, purpose and seed. Draw independent uniform values in [0,1) for every potential move in each of 100 evaluation episodes. Reuse the same episode and step draws for the three policies, testing for a failure when the draw is below p. The random policy has its own action stream. The shortest-path policy minimizes remaining unweighted hops, ignoring failures. The learned policy freezes the table and uses no exploration. Changing the evaluation seed must leave the entire training history and action table unchanged.

Report the mean return, mean move count and fraction reaching Goal over those 100 episodes, plus the paired episode records. Inspect a move sequence to see which choices paid off. These repeats measure variation under the simulated transitions and random policy for a single trained table. They do not measure variation across independent training runs. Repeated tuning on these evaluation seeds compromises an independent comparison.
