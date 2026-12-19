# Worked solutions

<div class="callout" markdown="1">
**Read this after you have marked yourself.** A mark scheme tells you *what* earns a mark. A worked solution shows you *how the answer is built*: the equation, the rearrangement, the substitution, the unit, and the sentence that turns a fact into an explanation. Cover the solution, attempt the question again, then compare line by line.
</div>

## The five-line calculation

Every calculation in this pack can be laid out in five lines. Examiners do not reward neatness, but they do reward visibility: if the method is on the page, an arithmetic slip costs one mark, not all of them.

| Line | What to write | Example |
|---|---|---|
| 1 | The equation in symbols | `v = f λ` |
| 2 | The rearrangement, if needed | `λ = v ÷ f` |
| 3 | The substitution with units converted | `λ = 340 ÷ 250` |
| 4 | The answer with a unit | `λ = 1.36 m` |
| 5 | A sanity check | "About 1.4 m — plausible for a low note." |

The most common lost mark is not the physics. It is a value in centimetres substituted into a metres equation, or an answer with no unit. Convert **before** you substitute, and write the unit **with** the number.

## Mechanics and energy

### Example 1 · D1(b) — distance from a velocity–time graph

**Question.** A cyclist's velocity rises from 0 to 8 m/s in 4 s, stays at 8 m/s for 2 s, then falls to 0 in 2 s. Find the total distance.

**Solution.**

1. Distance is the area under the velocity–time graph.
2. Split the area into a triangle, a rectangle and a triangle:
   - 0–4 s: ½ × 4 × 8 = 16 m
   - 4–6 s: 2 × 8 = 16 m
   - 6–8 s: ½ × 2 × 8 = 8 m
3. Total = 16 + 16 + 8 = **40 m**.

**Why this earns full marks.** The method mark is for "area under the graph", not for the three separate areas. The answer mark follows the correct total. If you write only `40 m` with no area statement, you may still earn the answer mark, but you lose the method mark if the answer is wrong.

**Common wrong turn.** Using the average velocity only for the first section and then adding the rectangle twice. Sketch the three shapes before calculating.

### Example 2 · R2-07 — kinetic energy

**Question.** A car of mass 800 kg travels at 15 m/s. Calculate its kinetic energy.

**Solution.**

`KE = ½ m v²`  
`KE = ½ × 800 × 15²`  
`KE = 400 × 225`  
`KE = 90 000 J` (90 kJ)

**Why this earns full marks.** The equation mark is separate from the answer mark. Squaring only the velocity — not the mass — is the point of the question. Write `15²`, not `15 × 2`.

**Common wrong turn.** `½ × 800 × 15 = 6000 J`. That is momentum divided by two, not kinetic energy.

### Example 3 · R3-08 — gravitational potential energy to kinetic energy

**Question.** A 500 kg roller-coaster car starts from rest at a height of 20 m. Ignoring friction, calculate its speed at the bottom. Use g = 9.8 N/kg.

**Solution.**

1. GPE at the top = m g h = 500 × 9.8 × 20 = 98 000 J.
2. At the bottom, all of this has become kinetic energy: ½ m v² = 98 000.
3. Rearrange: v² = (2 × 98 000) ÷ 500 = 392.
4. v = √392 = **19.8 m/s** (allow 20 m/s).

**Why this earns full marks.** The first mark is for calculating the GPE. The second is for setting it equal to ½mv². The third is for the square root. A candidate who writes `v = 98 000 ÷ 500 = 196 m/s` has forgotten both the ½ and the square root; the method mark for equating energies may still be visible, but the answer is wrong.

**Common wrong turn.** Using `v = √(2gh)` is fine, but only if you show that it comes from equating ½mv² and mgh. The mass cancels, which is a useful check: the answer should not depend on the 500 kg.

### Example 4 · R5-01 — energy lost on a roller coaster

**Question.** A 400 kg car starts from rest at the top of a 30 m drop. At the bottom its speed is 22 m/s. Calculate the GPE at the top, the KE at the bottom, and explain the difference. Use g = 9.8 N/kg.

**Solution.**

(a) `GPE = m g h = 400 × 9.8 × 30 = 117 600 J` (1.18 × 10⁵ J).

(b) `KE = ½ m v² = ½ × 400 × 22² = 96 800 J` (9.68 × 10⁴ J).

(c) Difference = 117 600 − 96 800 = 20 800 J.  
This energy has been transferred to the surroundings by friction and air resistance. It is dissipated as thermal energy and sound, so the mechanical energy is not conserved.

**Why this earns full marks.** In (c), "friction" alone is a label, not an explanation. The examiner needs the transfer: mechanical energy → thermal/sound in the surroundings. The numerical difference is evidence, not the explanation.

**Common wrong turn.** Writing "energy is lost" without saying where it went. Energy is conserved; it is transferred to a store that is not useful to the ride.

### Example 5 · R5-05 — power available in the wind

**Question.** A wind turbine has blades sweeping a circle of radius 40 m. The wind speed is 12 m/s and the density of air is 1.2 kg/m³. Calculate the area swept, the kinetic energy passing through it each second, and the efficiency if the output is 1.5 MW.

**Solution.**

(a) `A = π r² = π × 40² = 5.0 × 10³ m²` (5027 m²).

(b) In one second, the volume passing through is `A v = 5027 × 12 = 6.03 × 10⁴ m³`.  
Mass per second = `ρ V = 1.2 × 6.03 × 10⁴ = 7.24 × 10⁴ kg`.  
Kinetic energy per second = `½ m v² = ½ × 7.24 × 10⁴ × 12² = 5.2 × 10⁶ W` (5.2 MW).

(c) `Efficiency = useful output ÷ total input = 1.5 ÷ 5.2 = 0.29 = 29%`.

**Why this earns full marks.** This is a chain calculation. Each line creates the quantity the next line needs: area → volume per second → mass per second → energy per second. Write the chain, not one compressed line.

**Common wrong turn.** Using the turbine radius as a diameter, or forgetting to convert MW to W. Both change the answer by a factor of four or a thousand.

### Example 6 · R4-07 — specific heat capacity

**Question.** A student heats 1.0 kg of water with a 12 V, 4.0 A immersion heater for 300 s. The temperature rises by 3.0 °C. Calculate the energy supplied and the specific heat capacity. Explain why the value is higher than 4200 J/kg °C.

**Solution.**

(a) `E = I V t = 4.0 × 12 × 300 = 14 400 J`.

(b) `c = E ÷ (m ΔT) = 14 400 ÷ (1.0 × 3.0) = 4800 J/kg °C`.

(c) Some of the 14 400 J is transferred to the surroundings and the container, so not all of it heats the water. Using the full energy in the calculation makes the calculated `c` too high.

**Why this earns full marks.** The equation `E = IVt` is not on the front of the paper for this context; you are expected to combine `P = IV` and `E = Pt`. In (c), the direction of the error matters: energy lost means the top of the fraction is too large, so `c` is too large.

**Common wrong turn.** Using `E = VIt` but forgetting that the temperature rise is 3.0 °C, not 3.0 K plus 273. A temperature **difference** is the same in °C and K.

### Example 7 · M1-02 — forces on an accelerating car

**Question.** A 1200 kg car accelerates from rest to 20 m/s in 8.0 s. The driving force is 4500 N. Calculate the acceleration, the resultant force and the resistive force. Explain why a larger driving force is needed at 30 m/s.

**Solution.**

(a) `a = (v − u) ÷ t = (20 − 0) ÷ 8.0 = 2.5 m/s²`.

(b) `F = m a = 1200 × 2.5 = 3000 N`.

(c) `Resultant = driving − resistive`, so `3000 = 4500 − F_resistive`.  
`F_resistive = 1500 N`.

(d) At 30 m/s, air resistance is larger. A larger driving force is needed to balance it so that the resultant force is zero and the car can travel at constant speed.

**Why this earns full marks.** The resultant force is not the driving force. The 3000 N is the **net** force that produces the acceleration; the resistive force is the difference between the driving force and the net force. Draw the two arrows before calculating.

**Common wrong turn.** Writing `F = 4500 N` in (b). That is the driving force, not the resultant. The car would accelerate faster if there were no resistance.

### Example 8 · M1-04 — series and parallel resistors

**Question.** A 12 V battery is connected to a 6 Ω resistor in series with a parallel combination of 12 Ω and 4 Ω. Calculate the parallel resistance, total resistance, current from the battery, current in the 4 Ω resistor, and power in the 6 Ω resistor.

**Solution.**

(a) `1/R_p = 1/12 + 1/4 = 1/12 + 3/12 = 4/12`, so `R_p = 3.0 Ω`.

(b) `R_total = 6 + 3 = 9.0 Ω`.

(c) `I = V ÷ R = 12 ÷ 9.0 = 1.33 A`.

(d) p.d. across the parallel combination = `I R_p = 1.33 × 3.0 = 4.0 V`.  
Current in 4 Ω = `V ÷ R = 4.0 ÷ 4.0 = 1.0 A`.

(e) Power in 6 Ω = `I² R = (1.33)² × 6.0 = 10.7 W`.

**Why this earns full marks.** In (d), the 12 V is **not** across the 4 Ω resistor; the series resistor takes some of it. Find the p.d. across the parallel section first. In (e), use the current through the 6 Ω resistor, which is the total current.

**Common wrong turn.** Assuming the current splits equally between 12 Ω and 4 Ω. It splits in inverse proportion to resistance: the 4 Ω branch carries three times the current of the 12 Ω branch.

### Example 9 · M1-08 — power and efficiency

**Question.** A 60 kg student climbs 4.0 m of stairs in 6.0 s. Calculate the gain in GPE and the average power. A 20% efficient lamp is supplied with 500 J; calculate the useful light energy and the wasted energy.

**Solution.**

(a) `GPE = m g h = 60 × 9.8 × 4.0 = 2352 J`.

(b) `P = E ÷ t = 2352 ÷ 6.0 = 392 W`.

(c) Useful = `0.20 × 500 = 100 J`. Wasted = `500 − 100 = 400 J`.

**Why this earns full marks.** Power is energy per second, so the time must be in seconds. Efficiency is a fraction of the **input**; the wasted energy is the rest. A 20% efficient lamp wastes 80%, not 20%.

**Common wrong turn.** Multiplying 500 by 0.8 and calling it useful. Read the question: "20% efficient" means 20% useful.

### Example 10 · M2-05 — heating a block

**Question.** A 2.0 kg aluminium block is heated from 20 °C to 80 °C. The specific heat capacity of aluminium is 900 J/kg °C. A 1500 W heater supplies the energy. Calculate the energy and the time.

**Solution.**

`E = m c ΔT = 2.0 × 900 × (80 − 20) = 108 000 J`.  
`t = E ÷ P = 108 000 ÷ 1500 = 72 s`.

**Why this earns full marks.** ΔT is 60 °C, not 80 °C. The heater power is 1500 J per second, so dividing energy by power gives seconds directly. If you convert to minutes, 1.2 minutes is also acceptable if the unit is clear.

**Common wrong turn.** Using 80 °C as ΔT, which gives 144 000 J and 96 s. The block starts at 20 °C, so only the rise matters.

### Example 11 · M2-07 — transformer

**Question.** A transformer has 2400 turns on the primary and 120 turns on the secondary. The primary is connected to 230 V a.c. The secondary current is 4.0 A. Calculate the secondary voltage, output power and primary current, assuming 100% efficiency.

**Solution.**

(a) `Vp ÷ Vs = Np ÷ Ns`, so `Vs = Vp × Ns ÷ Np = 230 × 120 ÷ 2400 = 11.5 V`.

(b) `P = V I = 11.5 × 4.0 = 46 W`.

(c) For 100% efficiency, input power = output power: `230 × Ip = 46`, so `Ip = 0.20 A`.

**Why this earns full marks.** The turns ratio is a ratio, not a difference. A step-down transformer has fewer secondary turns, so the secondary voltage is smaller. In (c), the power is the bridge between the two coils.

**Common wrong turn.** Using `Vs = 230 × 2400 ÷ 120 = 4600 V`. That is a step-up calculation; check whether the secondary has more or fewer turns.

### Example 12 · R3-03 — potential divider with an LDR

**Question.** An LDR is in series with a fixed 1.0 kΩ resistor across a 9.0 V supply. In darkness the LDR is 4.0 kΩ. Calculate the p.d. across the LDR and state what happens in light.

**Solution.**

Total resistance = `1.0 + 4.0 = 5.0 kΩ`.  
Current = `9.0 ÷ 5000 = 1.8 × 10⁻³ A`.  
p.d. across LDR = `I R = 1.8 × 10⁻³ × 4000 = 7.2 V`.

In light, the LDR's resistance falls, so its share of the supply voltage falls: the p.d. across it **decreases**.

**Why this earns full marks.** The current is the same through both components in series. The p.d. divides in proportion to resistance: the 4 kΩ LDR takes 4/5 of 9.0 V = 7.2 V. That ratio check is faster than the full current calculation and is acceptable if shown.

**Common wrong turn.** Saying the p.d. increases in light because "more current flows". More current does flow, but the LDR's resistance falls by more, so its p.d. falls.

## Explanation models

### Example 13 · R4-01 — the skydiver

**Question.** Explain the motion of a skydiver from the moment of the jump until after the parachute opens.

**Model answer.**

At the instant of the jump, the only force is weight, so the resultant force is large and the skydiver accelerates downwards. As speed increases, air resistance increases. The resultant force decreases, so the acceleration decreases. Eventually air resistance equals weight; the resultant force is zero and the skydiver falls at terminal velocity. When the parachute opens, the surface area increases, so air resistance becomes much larger than weight. The resultant force is upwards, the skydiver decelerates, and air resistance falls until it again equals weight at a lower terminal velocity.

**Why this earns full marks.** The answer follows the **cause → mechanism → consequence** chain at each stage: force → acceleration → velocity → drag → resultant force. It does not jump from "parachute opens" to "slows down" without the upward resultant force.

### Example 14 · R4-09 — electromagnetic induction

**Question.** Explain how moving a magnet into a coil induces a voltage, and how the voltage can be increased.

**Model answer.**

The magnet's field lines cut the coil, so the magnetic flux through the coil changes. This changing flux induces an electromotive force (voltage) across the coil. The induced voltage can be increased by moving the magnet faster, using a stronger magnet, increasing the number of turns on the coil, or inserting an iron core.

**Why this earns full marks.** "Cutting field lines" and "changing flux" are the mechanism. "It induces a voltage" is the consequence. The list of increases is separate and each is a distinct physical change.

### Example 15 · R5-06 — loudspeaker and microphone

**Question.** Explain how a loudspeaker produces sound from an alternating current, and how a microphone produces an alternating current from sound.

**Model answer.**

In a loudspeaker, the alternating current in the coil reverses direction repeatedly. The force on the coil in the magnetic field therefore reverses, so the coil and cone vibrate back and forth. The vibrating cone pushes and pulls the air, producing a sound wave with the same frequency as the a.c.

In a microphone, sound waves make the diaphragm vibrate. The coil moves in the magnetic field, so field lines are cut and the flux through the coil changes. This induces an alternating voltage across the coil with the same frequency as the sound wave.

**Why this earns full marks.** The two devices are reverse energy transfers: electrical → kinetic → sound, and sound → kinetic → electrical. Naming the force reversal in the loudspeaker and the flux change in the microphone is what separates a 6/6 from a 3/6.

### Example 16 · M1-09 — conduction and gas pressure

**Question.** Explain conduction through the base of a metal pan, and why the pressure of a fixed mass of gas rises when it is heated at constant volume.

**Model answer.**

Particles at the hot end of the metal gain kinetic energy and vibrate more. They collide with neighbouring particles and transfer energy along the metal. Free electrons also move through the metal and transfer energy quickly, which is why metals conduct well.

For the gas, the particles move faster at the higher temperature. They collide with the container walls more frequently and with greater force. Force per unit area is pressure, so the pressure increases.

**Why this earns full marks.** In the metal, both lattice vibrations and free electrons are credited. In the gas, the answer needs **frequency** and **force** of collisions; "they move faster" alone is not enough.

### Example 17 · M2-02 — charging by friction

**Question.** A polythene rod is rubbed with a dry cloth and becomes negatively charged. Explain how, and explain why a neutral piece of paper is attracted to it.

**Model answer.**

Rubbing transfers electrons from the cloth to the rod. The rod gains an excess of negative charge, and the cloth is left with an equal positive charge; charge is conserved.

The negative rod repels electrons in the paper, so the near side of the paper becomes positively charged (induced charge). The positive near side is attracted to the negative rod. The attraction is greater than the repulsion of the more distant negative side, so the paper is attracted overall.

**Why this earns full marks.** "Friction creates charge" is wrong; charge is transferred. The attraction of a neutral object needs **induction** and the **distance** argument, otherwise it looks like a contradiction: a neutral object should feel no net force.

### Example 18 · M2-06 — particles in solids and gases

**Question.** Describe the arrangement and motion of particles in a solid and in a gas, and explain why compressing a gas at constant temperature raises its pressure.

**Model answer.**

In a solid, particles are closely packed in a regular arrangement and vibrate about fixed positions. In a gas, particles are far apart with a random arrangement and move quickly in random directions.

When a gas is compressed at constant temperature, the same number of molecules occupies a smaller volume. The molecules collide with the container walls more frequently. Each collision exerts a force on the wall, so the force per unit area — the pressure — increases.

**Why this earns full marks.** The particle description needs both **arrangement** and **motion** for each state. The pressure explanation needs the collision frequency, not just "the particles are squashed".

## How to build a 6-mark answer

1. **Underline the command word.** "Explain" needs a mechanism; "describe" needs a sequence; "evaluate" needs both sides and a judgement.
2. **Make a three-column plan in the margin:** cause | mechanism | consequence.
3. **Write one idea per sentence.** Two ideas crammed into one sentence often earn one mark instead of two.
4. **Use the physics vocabulary** the mark scheme expects: resultant force, terminal velocity, induced voltage, thermal energy, frequency of collisions.
5. **Do not add a conclusion unless the command word asks for one.** A judgement is only needed for "evaluate" or "suggest and justify".
6. **Check the tariff.** A 4-mark answer usually needs four distinct credited points, not four sentences saying the same thing.

<div class="callout hard" markdown="1">
**The final test:** read your answer as if you were the examiner. Can you put a tick next to four separate ideas? If two sentences make the same point, you have written one idea twice.
</div>
