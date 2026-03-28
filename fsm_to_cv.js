/**
 * FSM to CircuitVerse Circuit JSON Converter
 * GSoC 2026 - Project 3: FSM to Circuit Synthesizer
 * 
 * Converts a Moore FSM JSON into a CircuitVerse-compatible .cv circuit file.
 * Supports binary state encoding and generates D Flip-Flops + logic gates.
 */

// ─────────────────────────────────────────────
// SAMPLE INPUT: Traffic Light FSM
// ─────────────────────────────────────────────
const fsmData = {
  id: "CV_Traffic_Light_01",
  type: "Moore",
  initial_state: "RED",
  clocked: true,
  states: [
    { name: "RED",    output: { red: 1, yellow: 0, green: 0 } },
    { name: "GREEN",  output: { red: 0, yellow: 0, green: 1 } },
    { name: "YELLOW", output: { red: 0, yellow: 1, green: 0 } }
  ],
  transitions: [
    { from: "RED",    to: "GREEN",  condition: "timer_done" },
    { from: "GREEN",  to: "YELLOW", condition: "timer_done" },
    { from: "YELLOW", to: "RED",    condition: "timer_done" }
  ],
  inputs:  [{ name: "timer_done" }],
  outputs: ["red", "yellow", "green"]
};

// ─────────────────────────────────────────────
// STEP 1: Binary State Encoding
// ─────────────────────────────────────────────
function encodeStates(states) {
  const numBits = Math.ceil(Math.log2(states.length)) || 1;
  const encoding = {};
  states.forEach((state, index) => {
    encoding[state.name] = index.toString(2).padStart(numBits, "0");
  });
  return { encoding, numBits };
}

// ─────────────────────────────────────────────
// STEP 2: Build State Transition Table
// ─────────────────────────────────────────────
function buildTransitionTable(fsm, encoding) {
  const table = [];
  fsm.states.forEach(state => {
    fsm.inputs.forEach(input => {
      const transition = fsm.transitions.find(
        t => t.from === state.name && t.condition === input.name
      );
      const nextStateName = transition ? transition.to : state.name;
      table.push({
        currentState:     state.name,
        currentEncoding:  encoding[state.name],
        input:            input.name,
        nextState:        nextStateName,
        nextEncoding:     encoding[nextStateName],
        output:           state.output
      });
    });
  });
  return table;
}

// ─────────────────────────────────────────────
// STEP 3: Generate Boolean Equations
// (Simple direct mapping — no minimization for MVP)
// ─────────────────────────────────────────────
function generateBooleanEquations(table, numBits, outputs) {
  const nextStateBits = {};
  const outputEqs     = {};

  // Next-state equations: one per flip-flop bit
  for (let bit = 0; bit < numBits; bit++) {
    const key = `Q${bit}_next`;
    nextStateBits[key] = [];
    table.forEach(row => {
      if (row.nextEncoding[numBits - 1 - bit] === "1") {
        nextStateBits[key].push(
          `(state=${row.currentEncoding} AND ${row.input}=1)`
        );
      }
    });
  }

  // Output equations: Moore — output depends only on current state
  outputs.forEach(out => {
    outputEqs[out] = [];
    table.forEach(row => {
      if (row.output[out] === 1) {
        const alreadyAdded = outputEqs[out].some(
          eq => eq === `state=${row.currentEncoding}`
        );
        if (!alreadyAdded) {
          outputEqs[out].push(`state=${row.currentEncoding}`);
        }
      }
    });
  });

  return { nextStateBits, outputEqs };
}

// ─────────────────────────────────────────────
// STEP 4: Generate CircuitVerse JSON
// Based on real .cv file structure extracted from CircuitVerse simulator
// ─────────────────────────────────────────────
function generateCVJson(fsm, encoding, numBits, table) {
  // Layout constants — spacing between components on canvas
  const GRID       = 100;
  const START_X    = 200;
  const START_Y    = 200;

  const allNodes   = [];
  const flipFlops  = [];
  const andGates   = [];
  const orGates    = [];
  const inputs     = [];
  const outputs    = [];
  const clocks     = [];

  let nodeId       = 0;
  let componentX   = START_X;

  // ── Clock ──────────────────────────────────
  const clockNodeId = nodeId++;
  allNodes.push({
    x: 10, y: 0, type: 1, bitWidth: 1, label: "", connections: []
  });
  clocks.push({
    x: componentX,
    y: START_Y + 50,
    objectType: "Clock",
    label: "CLK",
    direction: "RIGHT",
    labelDirection: "LEFT",
    propagationDelay: 0,
    customData: {
      nodes: { output1: clockNodeId },
      constructorParamaters: ["RIGHT"]
    }
  });
  componentX += GRID;

  // ── Input nodes (one per FSM input) ────────
  const inputNodeIds = {};
  fsm.inputs.forEach((inp, i) => {
    const nid = nodeId++;
    allNodes.push({
      x: 10, y: 0, type: 1, bitWidth: 1, label: inp.name, connections: []
    });
    inputNodeIds[inp.name] = nid;
    inputs.push({
      x: componentX,
      y: START_Y + i * 60,
      objectType: "Input",
      label: inp.name,
      direction: "RIGHT",
      labelDirection: "LEFT",
      propagationDelay: 0,
      customData: {
        nodes: { output1: nid },
        values: { state: 0 },
        constructorParamaters: ["RIGHT", 1, {}]
      }
    });
  });
  componentX += GRID;

  // ── D Flip-Flops (one per state bit) ───────
  const ffNodeIds = [];
  for (let bit = 0; bit < numBits; bit++) {
    const clkNid  = nodeId++;
    const dNid    = nodeId++;
    const qNid    = nodeId++;
    const qInvNid = nodeId++;
    const rstNid  = nodeId++;
    const preNid  = nodeId++;
    const enNid   = nodeId++;

    allNodes.push(
      { x: -20, y:  10, type: 0, bitWidth: 1, label: "Clock",              connections: [clockNodeId] },
      { x: -20, y: -10, type: 0, bitWidth: 1, label: "D",                  connections: [] },
      { x:  20, y: -10, type: 1, bitWidth: 1, label: `Q${bit}`,            connections: [] },
      { x:  20, y:  10, type: 1, bitWidth: 1, label: `Q${bit}_inv`,        connections: [] },
      { x:  10, y:  20, type: 0, bitWidth: 1, label: "Asynchronous Reset", connections: [] },
      { x:   0, y:  20, type: 0, bitWidth: 1, label: "Preset",             connections: [] },
      { x: -10, y:  20, type: 0, bitWidth: 1, label: "Enable",             connections: [] }
    );

    ffNodeIds.push({ clkNid, dNid, qNid, qInvNid, rstNid, preNid, enNid });

    flipFlops.push({
      x: componentX + bit * GRID,
      y: START_Y,
      objectType: "DflipFlop",
      label: `FF_Q${bit}`,
      direction: "RIGHT",
      labelDirection: "LEFT",
      propagationDelay: 10,
      customData: {
        nodes: {
          clockInp:   clkNid,
          dInp:       dNid,
          qOutput:    qNid,
          qInvOutput: qInvNid,
          reset:      rstNid,
          preset:     preNid,
          en:         enNid
        },
        constructorParamaters: ["RIGHT", 1]
      }
    });
  }
  componentX += (numBits + 1) * GRID;

  // ── Output nodes (one per FSM output) ──────
  fsm.outputs.forEach((out, i) => {
    const nid = nodeId++;
    allNodes.push({
      x: -10, y: 0, type: 0, bitWidth: 1, label: out, connections: []
    });
    outputs.push({
      x: componentX,
      y: START_Y + i * 60,
      objectType: "Output",
      label: out,
      direction: "LEFT",
      labelDirection: "RIGHT",
      propagationDelay: 0,
      customData: {
        nodes: { inp1: nid },
        constructorParamaters: ["LEFT", 1, {}]
      }
    });
  });

  // ─────────────────────────────────────────
  // Assemble final CircuitVerse JSON
  // Matches the exact structure of a real .cv file
  // ─────────────────────────────────────────
  const scopeId = Date.now();
  const cvJson = {
    name:             fsm.id,
    timePeriod:       500,
    clockEnabled:     true,
    projectId:        `FSM_${fsm.id}_${scopeId}`,
    focussedCircuit:  scopeId,
    orderedTabs:      [scopeId.toString()],
    scopes: [
      {
        layout: {
          width:        800,
          height:       600,
          title_x:      400,
          title_y:      20,
          titleEnabled: true
        },
        verilogMetadata: {
          isVerilogCircuit: false,
          isMainCircuit:    false,
          code:             "// Auto-generated by FSM-to-CV Converter",
          subCircuitScopeIds: []
        },
        allNodes,
        id:          scopeId,
        name:        "Main",
        Input:       inputs,
        Output:      outputs,
        DflipFlop:   flipFlops,
        AndGate:     andGates,
        OrGate:      orGates,
        Clock:       clocks,
        restrictedCircuitElementsUsed: [],
        nodes: []
      }
    ]
  };

  return cvJson;
}

// ─────────────────────────────────────────────
// MAIN — Run the converter
// ─────────────────────────────────────────────
function convertFSMtoCV(fsm) {
  console.log("═══════════════════════════════════════");
  console.log("  FSM → CircuitVerse Converter");
  console.log("═══════════════════════════════════════\n");

  // Step 1: Encode states
  const { encoding, numBits } = encodeStates(fsm.states);
  console.log("▶ Step 1: State Encoding (Binary)");
  Object.entries(encoding).forEach(([state, code]) => {
    console.log(`   ${state.padEnd(10)} → ${code}`);
  });
  console.log(`   Flip-Flops needed: ${numBits}\n`);

  // Step 2: Transition table
  const table = buildTransitionTable(fsm, encoding);
  console.log("▶ Step 2: State Transition Table");
  console.log("   Current State | Input       | Next State | Next Encoding");
  console.log("   " + "─".repeat(62));
  table.forEach(row => {
    console.log(
      `   ${row.currentState.padEnd(14)} | ${row.input.padEnd(11)} | ${row.nextState.padEnd(10)} | ${row.nextEncoding}`
    );
  });
  console.log();

  // Step 3: Boolean equations
  const { nextStateBits, outputEqs } = generateBooleanEquations(
    table, numBits, fsm.outputs
  );
  console.log("▶ Step 3: Boolean Equations (Next-State Logic)");
  Object.entries(nextStateBits).forEach(([bit, conditions]) => {
    console.log(`   ${bit} = ${conditions.join(" OR ") || "0"}`);
  });
  console.log("\n▶ Step 3: Boolean Equations (Output Logic — Moore)");
  Object.entries(outputEqs).forEach(([out, conditions]) => {
    console.log(`   ${out} = ${conditions.join(" OR ") || "0"}`);
  });
  console.log();

  // Step 4: Generate CV JSON
  const cvJson = generateCVJson(fsm, encoding, numBits, table);
  console.log("▶ Step 4: CircuitVerse JSON Generated");
  console.log(`   Components: ${cvJson.scopes[0].DflipFlop.length} D Flip-Flop(s), ${cvJson.scopes[0].Input.length} Input(s), ${cvJson.scopes[0].Output.length} Output(s)\n`);

  return cvJson;
}

// Run it
const result = convertFSMtoCV(fsmData);
console.log("═══════════════════════════════════════");
console.log("  Generated CircuitVerse JSON:");
console.log("═══════════════════════════════════════");
console.log(JSON.stringify(result, null, 2));
