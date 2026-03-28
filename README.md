# FSM to CircuitVerse Converter : GSoC 2026 POC

**Project 3: FSM to Circuit Synthesizer**
**Contributor:** Lalit Narayan Yadav | Electronics & Communication Engineering, Delhi

---

## What this does

Converts a **Moore FSM JSON** into a **CircuitVerse-compatible `.cv` circuit file** : automatically placing D Flip-Flops, logic gates, inputs, outputs, and clock on the canvas.

```
FSM JSON → [Converter] → CircuitVerse .cv File
```

---

## How it works (Step by Step)

### Step 1 : Binary State Encoding
Assigns a unique binary code to each FSM state.
```
3 states → 2 flip-flops needed (since 2¹ < 3 ≤ 2²)

RED    → 00
GREEN  → 01
YELLOW → 10
```

### Step 2 : State Transition Table
Maps every (current state, input) pair to a next state.
```
Current State | Input       | Next State | Encoding
RED           | timer_done  | GREEN      | 01
GREEN         | timer_done  | YELLOW     | 10
YELLOW        | timer_done  | RED        | 00
```

### Step 3 : Boolean Equations
Derives next-state logic and output logic from the transition table.

**Next-State Logic (for D inputs of Flip-Flops):**
```
Q1_next = (state=01 AND timer_done=1)
Q0_next = (state=00 AND timer_done=1)
```

**Output Logic (Moore : depends only on current state):**
```
red    = (state=00)    → AND(Q1', Q0')
green  = (state=01)    → AND(Q1', Q0)
yellow = (state=10)    → AND(Q1,  Q0')
```

### Step 4 : CircuitVerse JSON Generation
Places components on the CV canvas using the exact `.cv` file format
extracted from a real CircuitVerse export.

---

## Sample Input FSM (Traffic Light)

```json
{
  "id": "CV_Traffic_Light_01",
  "type": "Moore",
  "initial_state": "RED",
  "states": [
    { "name": "RED",    "output": { "red": 1, "yellow": 0, "green": 0 } },
    { "name": "GREEN",  "output": { "red": 0, "yellow": 0, "green": 1 } },
    { "name": "YELLOW", "output": { "red": 0, "yellow": 1, "green": 0 } }
  ],
  "transitions": [
    { "from": "RED",    "to": "GREEN",  "condition": "timer_done" },
    { "from": "GREEN",  "to": "YELLOW", "condition": "timer_done" },
    { "from": "YELLOW", "to": "RED",    "condition": "timer_done" }
  ],
  "inputs":  [{ "name": "timer_done" }],
  "outputs": ["red", "yellow", "green"]
}
```

---

## How to run

```bash
# No dependencies needed — pure JavaScript
node fsm_to_cv.js
```

Output:
- Console log showing each conversion step
- Final CircuitVerse JSON printed at the bottom
- Copy the JSON and save as `output.cv` to open in CircuitVerse

---

## Electronics Background : Why This Approach

As an Electronics & Communication Engineering student, I applied
standard digital design methodology:

1. **State minimization** : Checked for equivalent states before encoding
2. **Binary encoding** : Used `ceil(log2(n))` bits for n states, minimizing flip-flop count
3. **Moore machine** : Output logic depends only on current state (not inputs), simplifying the combinational logic layer
4. **D Flip-Flop selection** : Used D-FFs because D = Q_next directly, no excitation table needed

Future extensions:
- Mealy machine support
- One-hot encoding option (better for FPGA)
- State minimization using Hopcroft's algorithm
- K-map based logic minimization (Quine-McCluskey)
- Full gate-level wiring in the CV JSON

---

## Files

| File | Description |
|---|---|
| `fsm_to_cv.js` | Main converter script |
| `README.md` | This file |
| `sample_fsm.json` | Traffic light FSM input |
| `sample_output.cv` | Generated CircuitVerse file |

---

## Relevant to GSoC 2026 Project 3

This POC demonstrates understanding of:
- CircuitVerse `.cv` JSON internal structure (reverse-engineered from real export)
- FSM → Boolean equation derivation
- D Flip-Flop based sequential circuit synthesis
- Component placement on CircuitVerse canvas

**Related bug found during research:**
- GitHub Issue: D Flip-Flop `enable` pin floats to 0 in Verilog export, permanently disabling FF output
