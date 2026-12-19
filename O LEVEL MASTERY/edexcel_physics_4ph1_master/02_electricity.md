# 2 · Electricity

<div class="chapter-intro" markdown="1">

**Big idea:** electric circuits are energy-transfer machines. A source raises charge to a higher voltage; the charge flows through components and loses energy as it goes. Current tells you how much charge flows each second, voltage tells you how much energy each coulomb carries, and resistance tells you how hard the component makes the charge work to get through.

**Exam weight:** 28 specification points, including 7 P-only points. Expect 25–35 marks across the two papers, with at least one circuit calculation, one I–V graph and one safety or electrostatics question.

</div>

<div class="spec-strip" markdown="1">
**Section 2 checklist:** 2.1 units · 2.2–2.6 mains safety, power and a.c./d.c. · 2.7–2.12 circuit behaviour and resistance · 2.13–2.21 circuit equations and energy · 2.22P–2.28P electrostatics  
**Paper tags:** 21 core points {1P} and 7 P-only points {2P}  
**Core practicals in this section:** 2.23P charging by friction
</div>

## 2.1 Electrical units {1P}

**Spec 2.1** — use the following units: ampere (A), coulomb (C), joule (J), ohm (Ω), second (s), volt (V) and watt (W)

### 2 · First-principles concept

Every electrical quantity is defined by an equation, and the unit follows from that equation. Charge is current × time, so one coulomb is one ampere-second. Voltage is energy per charge, so one volt is one joule per coulomb. Resistance is voltage per current, so one ohm is one volt per ampere. Power is energy per second, so one watt is one joule per second.

If you know the equation, you can rebuild the unit instead of memorising it. That is exactly what a mark scheme rewards when it asks you to “show that the unit is…”.

### 3 · Sub-category deep dive

| Quantity | Symbol | Unit | Unit from its equation |
|---|---|---|---|
| Current | I | ampere (A) | coulomb per second, C/s |
| Charge | Q | coulomb (C) | ampere × second, A s |
| Voltage (potential difference) | V | volt (V) | joule per coulomb, J/C |
| Resistance | R | ohm (Ω) | volt per ampere, V/A |
| Energy | E | joule (J) | volt × coulomb, V C |
| Power | P | watt (W) | joule per second, J/s |
| Time | t | second (s) | — |

**Worked example:** show that the watt is a joule per second.

P = E ÷ t, so the unit of power is J ÷ s = **J/s = W**.

**Worked example:** show that the ohm is a volt per ampere.

R = V ÷ I, so the unit of resistance is V ÷ A = **V/A = Ω**.

**Prefixes:** mA = 10⁻³ A, kV = 10³ V, kΩ = 10³ Ω, MJ = 10⁶ J. Convert before substituting. A current of 250 mA is 0.250 A; a resistance of 4.7 kΩ is 4700 Ω.

### 4 · Mandatory mark-scheme keywords

- **ampere (A)**, **coulomb (C)**, **joule (J)**, **ohm (Ω)**, **second (s)**, **volt (V)**, **watt (W)**
- **current is the rate of flow of charge**
- **voltage is energy transferred per unit charge**
- **one volt = one joule per coulomb**
- **convert mA to A**, **convert kΩ to Ω**

### 5 · Examiner report warnings

<div class="callout trap" markdown="1">
<p class="callout-title">Why students lose marks here</p>

- **Mixing milliamps and amps.** Substituting 250 instead of 0.250 into V = IR gives an answer 1000 times too large.
- **Writing “V” for both voltage and unit.** In an answer, italic *V* is the quantity and upright V is the unit; do not write “V = 12 V” as if the symbol and unit were the same thing.
- **Confusing charge and current.** Charge is measured in coulombs; current is measured in amperes and is the rate of charge flow.
- **Confusing energy and power.** A joule is an amount of energy; a watt is a rate of transferring energy.
- **Leaving a derived unit unexplained.** Show the equation; an unsupported unit statement earns little credit.

</div>

### 6 · Hard past-paper walkthrough

<div class="callout hard" markdown="1">
<p class="callout-title">Hard Question Walkthrough — deriving a unit (2 marks)</p>

**Question:** A student says, “Resistance is measured in volts.” Explain why this is only partly correct and show the correct unit.

**How to think:**

1. State the equation that defines resistance.
2. Substitute the units of voltage and current.
3. Give the named unit.

**Full-mark answer:**

Resistance is defined by R = V ÷ I. The unit is therefore volts per ampere, V/A, which is called the **ohm (Ω)**. A resistor has a resistance of 1 Ω when a voltage of 1 V drives a current of 1 A through it.

**Trap answers that score 0:**

- “It is volts.” — Voltage and resistance are different quantities.
- “It is amps.” — Current is not resistance.
- “Ω” with no reasoning — the question asks you to explain.

</div>

<div class="callout vocab" markdown="1">
<p class="callout-title">Complex Words Decoded — 2.1</p>

| Word | Plain meaning | Example |
|---|---|---|
| **Coulomb** | Unit of electric charge | 3 C flows in 2 s at 1.5 A |
| **Ampere** | Unit of current; one coulomb per second | 2 A means 2 C each second |
| **Volt** | Unit of voltage; one joule per coulomb | A 12 V battery gives 12 J/C |
| **Ohm** | Unit of resistance; one volt per ampere | 6 Ω limits current |
| **Watt** | Unit of power; one joule per second | A 60 W lamp transfers 60 J/s |

</div>

## 2.2–2.3 Mains safety and the heating effect of current {1P}

**Spec 2.2** — understand how the use of insulation, double insulation, earthing, fuses and circuit breakers protects the device or user in a range of domestic appliances

**Spec 2.3** — understand why a current in a resistor results in the electrical transfer of energy and an increase in temperature, and how this can be used in a variety of domestic contexts

### 2 · First-principles concept

Mains electricity is dangerous because a large current through the body can stop the heart or cause burns. Safety devices either **prevent current reaching the user** (insulation, double insulation, earthing) or **cut the current off quickly** when it becomes too large (fuses, circuit breakers).

The heating effect is unavoidable: charge moving through a resistor does work against resistance, so electrical energy is transferred to the thermal energy store of the resistor and its surroundings. Sometimes this is a nuisance; sometimes it is the whole point of the appliance.

### 3 · Sub-category deep dive

**Insulation.** Plastic or rubber covers the live wire so that a person cannot touch it. The insulation must be undamaged; a cracked cable exposes the live conductor.

**Double insulation.** An appliance with a plastic case and no metal parts connected to the mains has two layers of insulation: the wire insulation and the case itself. It does not need an earth wire. Class II appliances are marked with a square-inside-a-square symbol.

**Earthing.** The earth wire is connected to the metal case of an appliance and to the ground. If a fault makes the case live, current flows through the low-resistance earth wire to the ground. This large current melts the fuse or trips the circuit breaker, disconnecting the live wire and making the case safe.

**Fuses.** A fuse contains a thin wire that melts when the current exceeds its rating, breaking the circuit. The fuse must be in the live wire so that the appliance is isolated from the high voltage. A 3 A fuse is suitable for a device that draws less than 3 A; a 13 A fuse for a device that draws more.

**Circuit breakers.** An electromagnet or bimetallic strip trips a switch when the current is too large. Unlike a fuse, a circuit breaker can be reset. It breaks the circuit quickly and is more sensitive to small earth-leakage currents in an RCD (residual current device).

[[FIG:assets/figures/fig_02_uk_plug.jpg|**Inside a UK three-pin plug.** 1 cable grip · 2 neutral (blue) · 3 live (brown) · 4 earth (green/yellow) · 5 fuse. The fuse is in the live wire, so a fault disconnects the high-voltage side; the earth pin is longer so it makes contact first. *Source: Slashme, Wikimedia Commons, CC BY-SA 3.0.*]]

**Heating effect.** In a resistor, electrical energy is transferred to thermal energy. The temperature rise depends on the current, the resistance and the time. This is used in kettles, toasters, irons, fan heaters and incandescent lamps. It is a problem in computers, where fans and heat sinks remove waste heat, and in transmission cables, where thick low-resistance cables reduce heating losses.

**Worked example:** a 230 V kettle draws 8.7 A. Calculate its power and suggest a fuse rating.

P = IV = 8.7 × 230 = **2001 W ≈ 2.0 kW**. The current is 8.7 A, so a **13 A fuse** is appropriate; a 3 A fuse would melt in normal use.

### 4 · Mandatory mark-scheme keywords

- **insulation**, **double insulation**, **earth wire**, **live wire**, **neutral wire**
- **fuse melts**, **breaks the circuit**, **rated current**
- **circuit breaker**, **trips**, **can be reset**
- **low-resistance path to earth**
- **electrical energy transferred to thermal energy**
- **heating element**, **filament**, **kettle**, **toaster**

### 5 · Examiner report warnings

<div class="callout trap" markdown="1">
<p class="callout-title">Why students lose marks here</p>

- **Saying a fuse “makes the appliance safer” without saying how.** The mark is for the fuse melting and breaking the circuit when the current is too large.
- **Confusing the earth wire with the neutral wire.** The earth wire is a safety connection to the ground; the neutral wire completes the normal circuit.
- **Saying double insulation means “two wires”.** It means two layers of insulation, so no earth connection is needed.
- **Describing a circuit breaker as a fuse that can be reset.** A circuit breaker uses an electromagnet or bimetallic strip to trip a switch; it does not melt.
- **Forgetting that the fuse must be in the live wire.** A fuse in the neutral wire leaves the appliance connected to the live voltage.
- **Explaining heating as “friction between electrons”.** Say that charge does work against resistance, transferring electrical energy to thermal energy.

</div>

### 6 · Hard past-paper walkthrough

<div class="callout hard" markdown="1">
<p class="callout-title">Hard Question Walkthrough — safety explanation (4 marks)</p>

**Question:** A metal-cased electric heater develops a fault so that the live wire touches the case. Explain how the earth wire and fuse protect the user.

**How to think:**

1. Identify the path the fault current takes.
2. Explain why the current is large.
3. Explain what the fuse does.
4. Explain why the case becomes safe.

**Full-mark answer:**

The earth wire is connected to the metal case and to the ground. When the live wire touches the case, a low-resistance path is created from the live wire through the case and the earth wire to the ground. A large current flows. This current exceeds the fuse rating, so the fuse wire melts and breaks the circuit. The live wire is disconnected, so the case is no longer at a high voltage and the user cannot receive a shock.

**Trap answers that score 0:**

- “The earth wire takes the electricity away.” — It provides a path, but the fuse must still break the circuit.
- “The fuse melts because the heater is hot.” — The fuse responds to current, not to the heater’s temperature.
- “The user is safe because the case is plastic.” — The question says the case is metal.

</div>

<div class="callout vocab" markdown="1">
<p class="callout-title">Complex Words Decoded — 2.2–2.3</p>

| Word | Plain meaning | Example |
|---|---|---|
| **Live wire** | Wire at high voltage that carries current to the appliance | Brown wire in a mains cable |
| **Earth wire** | Safety wire connecting metal case to the ground | Green-and-yellow wire |
| **Double insulation** | Two layers of insulation; no earth needed | Plastic-cased drill |
| **Fuse rating** | Maximum current the fuse can carry before melting | 3 A, 13 A |
| **Thermal energy** | Energy stored in the vibration of particles | Heating element glows red |

</div>

## 2.4–2.6 Power, energy, a.c. and d.c. {1P}

**Spec 2.4** — know and use the relationship between power, current and voltage: power = current × voltage, P = IV, and apply the relationship to the selection of appropriate fuses

**Spec 2.5** — use the relationship between energy transferred, current, voltage and time: energy transferred = current × voltage × time, E = IVt

**Spec 2.6** — know the difference between mains electricity being alternating current (a.c.) and direct current (d.c.) being supplied by a cell or battery

### 2 · First-principles concept

Power is the rate of energy transfer. In a circuit, each coulomb that passes through a voltage V gains or loses V joules, and I coulombs pass each second. Multiplying the two gives the energy transferred each second: P = IV.

Energy is power multiplied by time: E = IVt. This is the same as saying energy = charge × voltage, because charge = current × time.

Mains electricity is **alternating current (a.c.)**: the current repeatedly reverses direction, typically 50 times per second in the UK. A cell or battery supplies **direct current (d.c.)**: the current flows in one direction only.

### 3 · Sub-category deep dive

**Power:**

P = IV

- P in watts (W)
- I in amperes (A)
- V in volts (V)

**Energy:**

E = IVt

- E in joules (J)
- t in seconds (s)

**Worked example:** a 12 V lamp carries a current of 2.5 A for 3.0 minutes. Calculate the energy transferred.

t = 3.0 × 60 = 180 s  
E = IVt = 2.5 × 12 × 180 = **5400 J = 5.4 kJ**

**Fuse selection:** calculate the current with I = P ÷ V, then choose the smallest standard fuse rating above that current. Standard ratings are often 3 A, 5 A and 13 A. A 2 kW mains appliance draws 2000 ÷ 230 = 8.7 A, so a 13 A fuse is needed.

**a.c. and d.c.:**

| Feature | Direct current (d.c.) | Alternating current (a.c.) |
|---|---|---|
| Direction | One direction only | Reverses repeatedly |
| Source | Cell, battery, solar cell | Mains generator |
| Graph of current against time | Horizontal line | Sine wave |
| Frequency in UK mains | — | 50 Hz |

On an oscilloscope, a.c. appears as a wave that crosses the zero line; d.c. appears as a horizontal line above or below zero. The peak voltage of UK mains is about 325 V, even though the stated voltage is 230 V; the 230 V is an average (root-mean-square) value.

### 4 · Mandatory mark-scheme keywords

- **power = current × voltage**, **P = IV**
- **energy transferred = current × voltage × time**, **E = IVt**
- **watt**, **joule**, **second**
- **alternating current**, **direct current**, **reverses direction**, **one direction**
- **frequency**, **50 Hz**, **mains**
- **fuse rating**, **smallest rating above the operating current**

### 5 · Examiner report warnings

<div class="callout trap" markdown="1">
<p class="callout-title">Why students lose marks here</p>

- **Forgetting to convert minutes to seconds.** E = IVt requires time in seconds; 3 minutes is 180 s, not 3.
- **Using P = IV with mains voltage but a battery current.** Match the voltage and current to the same component or source.
- **Choosing a fuse equal to the operating current.** The fuse must be rated slightly above the normal current, otherwise it melts in normal use.
- **Saying a.c. “changes voltage” only.** The defining feature is that the current repeatedly reverses direction.
- **Describing d.c. as “safer”.** The danger depends on voltage and current, not on a.c. versus d.c.
- **Mixing up power and energy.** Power is in watts; energy is in joules. A 2 kW kettle uses 2 kW of power, not 2 kJ of energy.

</div>

### 6 · Hard past-paper walkthrough

<div class="callout hard" markdown="1">
<p class="callout-title">Hard Question Walkthrough — fuse choice (4 marks)</p>

**Question:** A 230 V microwave oven has a power rating of 1150 W. Calculate the current and select a suitable fuse from 3 A, 5 A and 13 A. Explain your choice.

**How to think:**

1. Rearrange P = IV to I = P ÷ V.
2. Calculate the current.
3. Choose the next standard rating above the current.

**Full-mark answer:**

I = P ÷ V = 1150 ÷ 230 = **5.0 A**

The 5 A fuse is exactly at the operating current, so it could melt during normal surges. The next standard rating is **13 A**, which is above 5.0 A and will not melt in normal use, but will melt if a fault causes a much larger current.

**Trap answers that score 0:**

- 1150 × 230 = 264 500 A — multiplied instead of dividing.
- 3 A — below the operating current.
- “13 A because it is the biggest.” — The reason must be that it is above the operating current but still protects the device.

</div>

<div class="callout vocab" markdown="1">
<p class="callout-title">Complex Words Decoded — 2.4–2.6</p>

| Word | Plain meaning | Example |
|---|---|---|
| **Power** | Energy transferred per second | 1150 W |
| **Alternating current** | Current that reverses direction repeatedly | UK mains, 50 Hz |
| **Direct current** | Current in one direction only | Battery |
| **Frequency** | Number of cycles per second | 50 Hz |
| **Fuse rating** | Current at which the fuse melts | 13 A |

</div>

## 2.7–2.9 Series, parallel and I–V characteristics {1P}

**Spec 2.7** — explain why a series or parallel circuit is more appropriate for particular applications, including domestic lighting

**Spec 2.8** — understand how the current in a series circuit depends on the applied voltage and the number and nature of other components

**Spec 2.9** — describe how current varies with voltage in wires, resistors, metal filament lamps and diodes, and how to investigate this experimentally

### 2 · First-principles concept

Components in **series** form a single path: the same current passes through each component, and the supply voltage is shared between them. Components in **parallel** form separate branches: the voltage across each branch is the same, and the currents add.

A series circuit is simple and uses fewer wires, but if one component breaks the whole circuit stops, and each component receives only part of the voltage. A parallel circuit lets each branch operate independently at the full supply voltage — which is why domestic lighting and sockets are wired in parallel.

The **I–V characteristic** of a component is a graph of current against voltage. Its shape reveals whether resistance stays constant (ohmic conductor), increases with temperature (filament lamp) or depends on direction (diode).

### 3 · Sub-category deep dive

**Series circuits:**

- Same current through every component: I₁ = I₂ = I.
- Voltages add: V_total = V₁ + V₂.
- Total resistance adds: R_total = R₁ + R₂.
- If one component breaks, the circuit is broken.

**Parallel circuits:**

- Same voltage across each branch: V₁ = V₂ = V_supply.
- Currents add: I_total = I₁ + I₂.
- Adding a branch reduces the total resistance because there are more paths for charge.
- Each branch works independently.

**Domestic lighting:** lamps are connected in parallel so that each receives the full 230 V, can be switched independently, and continues to work if another lamp fails. Series wiring would make all lamps dimmer and would switch them all off together.

[[FIG:assets/figures/fig_02_series_parallel.jpg|**Series and parallel compared.** In series (left), the same current passes through both resistors and the supply p.d. is shared; in parallel (right), each branch has the full supply p.d. and the branch currents add. The meters show how ammeter and voltmeter connections differ. *Source: Xyzzy n, Wikimedia Commons, CC BY-SA 3.0.*]]

**I–V characteristics:**

| Component | Graph shape | Explanation |
|---|---|---|
| Metal wire at constant temperature | Straight line through origin | Resistance constant; obeys Ohm's law |
| Fixed resistor | Straight line through origin | Resistance constant |
| Filament lamp | Curve flattening at high voltage | Temperature rises, resistance increases, so current increases less than proportionally |
| Diode | Almost zero current in reverse; sharp rise above about 0.7 V forward | Diode conducts in one direction only |

[[FIG:assets/figures/fig_02_filament_iv.jpg|**I–V characteristics.** A metallic conductor at constant temperature gives a straight line through the origin; a filament lamp curves because its resistance rises as it heats; a diode conducts in one direction only. Resistance is V ÷ I at each point — never the gradient of an I–V graph. *Source: Krackpipe, Wikimedia Commons, CC BY-SA 3.0.*]]

**Investigating I–V:** connect the component in series with a variable resistor, ammeter and voltmeter. Vary the voltage in steps, record I and V, and plot I against V. For the filament lamp, allow it to cool between readings if you want reproducible points.

**Worked example:** two resistors, 6 Ω and 3 Ω, are connected in series across a 9 V supply. Calculate the current and the voltage across each resistor.

R_total = 6 + 3 = 9 Ω  
I = V ÷ R = 9 ÷ 9 = **1.0 A**  
V₆ = IR = 1.0 × 6 = **6.0 V**; V₃ = 1.0 × 3 = **3.0 V**; and 6 + 3 = 9 V checks.

### 4 · Mandatory mark-scheme keywords

- **series**, **parallel**, **same current**, **same voltage**
- **voltages add in series**, **currents add in parallel**
- **independent branches**, **full supply voltage**
- **I–V characteristic**, **ohmic conductor**, **resistance increases with temperature**
- **diode conducts in one direction**, **threshold voltage**
- **variable resistor**, **ammeter in series**, **voltmeter in parallel**

### 5 · Examiner report warnings

<div class="callout trap" markdown="1">
<p class="callout-title">Why students lose marks here</p>

- **Saying “current is used up” in a series circuit.** Current is conserved; energy is transferred. The same current leaves each component.
- **Adding voltages in a parallel circuit.** The voltage is the same across each branch; it is the currents that add.
- **Drawing the voltmeter in series.** A voltmeter is connected in parallel with the component; an ammeter is in series.
- **Describing a filament lamp as ohmic.** Its resistance changes as the filament heats up, so its I–V graph curves.
- **Forgetting which way a diode conducts.** The arrow in the diode symbol points in the direction of conventional current.
- **Saying parallel circuits have more resistance.** Adding a branch provides another path, so total resistance falls.

</div>

### 6 · Hard past-paper walkthrough

<div class="callout hard" markdown="1">
<p class="callout-title">Hard Question Walkthrough — filament lamp graph (4 marks)</p>

**Question:** The current through a filament lamp is measured as the voltage is increased. Sketch the I–V graph and explain its shape.

**How to think:**

1. Start with a straight line through the origin at low voltage.
2. As voltage rises, the filament gets hotter.
3. Higher temperature means higher resistance, so the gradient falls.

**Full-mark answer:**

The graph starts as a straight line through the origin, then curves so that the current rises more slowly at higher voltages. The gradient decreases.

As the voltage increases, more energy is transferred to the filament each second, so its temperature rises. In a metal, higher temperature makes the ions vibrate more, which increases the resistance. With higher resistance, the current is smaller than it would be if the resistance stayed constant.

**Trap answers that score 0:**

- A straight line all the way — ignores the heating effect.
- A curve that bends upwards — resistance would have to decrease as temperature rises.
- “The lamp obeys Ohm's law because it is a metal.” — Ohm's law applies only at constant temperature.

</div>

<div class="callout vocab" markdown="1">
<p class="callout-title">Complex Words Decoded — 2.7–2.9</p>

| Word | Plain meaning | Example |
|---|---|---|
| **Series** | One path for current | Two lamps in a single loop |
| **Parallel** | Separate branches | Household lights |
| **I–V characteristic** | Graph of current against voltage | Filament lamp curve |
| **Ohmic** | Resistance constant at constant temperature | Metal wire |
| **Threshold voltage** | Voltage at which a diode starts conducting | About 0.7 V |

</div>

## 2.10–2.12 Resistance, LDRs and thermistors {1P}

**Spec 2.10** — describe the qualitative effect of changing resistance on the current in a circuit

**Spec 2.11** — describe the qualitative variation of resistance of light-dependent resistors (LDRs) with illumination and thermistors with temperature

**Spec 2.12** — know that lamps and LEDs can be used to indicate the presence of a current in a circuit

### 2 · First-principles concept

Resistance opposes the flow of charge. For a fixed voltage, increasing the resistance decreases the current; decreasing the resistance increases the current. This is the qualitative meaning of V = IR: current and resistance are inversely related when voltage is constant.

Some resistors are **sensors**: their resistance changes with their environment. An **LDR** (light-dependent resistor) has a resistance that falls as illumination increases. A **thermistor** (negative temperature coefficient) has a resistance that falls as temperature increases. These are used in automatic switches, thermostats and light meters.

### 3 · Sub-category deep dive

**Changing resistance:**

- Increase R → current falls.
- Decrease R → current rises.
- At constant resistance, increasing V increases I in proportion.

**LDR:**

| Illumination | Resistance | Current in a fixed circuit |
|---|---|---|
| Dark | High | Low |
| Bright | Low | High |

Applications: automatic street lights, night lights, light meters, burglar alarms.

**Thermistor (NTC):**

| Temperature | Resistance | Current in a fixed circuit |
|---|---|---|
| Cold | High | Low |
| Hot | Low | High |

Applications: thermostats, fire alarms, engine temperature sensors, oven controls.

**Indicator lamps and LEDs:** a lamp or LED in series with a component shows that current is flowing. An LED needs a series resistor to limit the current, and it conducts only in the forward direction. A lamp is a simple indicator but wastes more energy as heat.

**Worked example:** a 6.0 V supply is connected to a resistor. When the resistance is 12 Ω, the current is 0.50 A. The resistance is then increased to 24 Ω. Calculate the new current.

I = V ÷ R = 6.0 ÷ 24 = **0.25 A**. Doubling the resistance halves the current at constant voltage.

**Sensor circuit reasoning:** in a series circuit containing an LDR and a fixed resistor, the voltage across each component depends on their resistances. In bright light, the LDR resistance falls, so its share of the voltage falls and the voltage across the fixed resistor rises. This change can be used to switch a circuit on or off.

### 4 · Mandatory mark-scheme keywords

- **resistance opposes current**
- **increase resistance → decrease current** (at constant voltage)
- **LDR: resistance decreases as illumination increases**
- **thermistor: resistance decreases as temperature increases**
- **sensor**, **potential divider**, **voltage across the component changes**
- **lamp**, **LED**, **indicator**, **series resistor**

### 5 · Examiner report warnings

<div class="callout trap" markdown="1">
<p class="callout-title">Why students lose marks here</p>

- **Reversing the LDR trend.** LDR resistance is high in the dark and low in bright light, not the other way round.
- **Reversing the thermistor trend.** An NTC thermistor's resistance falls as temperature rises.
- **Saying the LDR “produces current”.** It changes resistance; the current comes from the supply.
- **Forgetting the fixed resistor in a sensor circuit.** The fixed resistor converts the resistance change into a voltage change that can be measured or used to switch a device.
- **Connecting an LED without a protective resistor.** The LED can draw too much current and burn out.
- **Describing an LED as a sensor.** It is an indicator, not a light sensor.

</div>

### 6 · Hard past-paper walkthrough

<div class="callout hard" markdown="1">
<p class="callout-title">Hard Question Walkthrough — sensor circuit (4 marks)</p>

**Question:** A street light uses an LDR in a circuit. Explain why the light switches on when it gets dark.

**How to think:**

1. State how LDR resistance changes with light.
2. Explain how that changes the voltage across the LDR or another component.
3. Link the voltage change to the switching mechanism.

**Full-mark answer:**

In the dark, the resistance of the LDR is high. In a potential-divider circuit, the LDR takes a larger share of the supply voltage. The voltage across the LDR rises (or the voltage across the fixed resistor falls), and this voltage change is detected by the control circuit, which switches the lamp on. In daylight, the LDR resistance is low, so the voltage across it falls and the lamp switches off.

**Trap answers that score 0:**

- “The LDR generates electricity in the dark.” — It is a resistor, not a generator.
- “Resistance increases, so current increases.” — At constant voltage, higher resistance means lower current.
- “The light comes on because it is dark.” — This restates the question and gives no mechanism.

</div>

<div class="callout vocab" markdown="1">
<p class="callout-title">Complex Words Decoded — 2.10–2.12</p>

| Word | Plain meaning | Example |
|---|---|---|
| **LDR** | Resistor whose resistance falls with light | Street-light sensor |
| **Thermistor** | Resistor whose resistance falls with temperature | Oven thermostat |
| **Illumination** | Amount of light falling on a surface | Bright sunlight |
| **Potential divider** | Circuit that splits voltage between components | LDR and fixed resistor |
| **Indicator** | Component that shows current is flowing | LED |

</div>

## 2.13–2.17 Voltage, current, resistance, charge and current {1P}

**Spec 2.13** — know and use the relationship between voltage, current and resistance: voltage = current × resistance, V = IR

**Spec 2.14** — know that current is the rate of flow of charge

**Spec 2.15** — know and use the relationship between charge, current and time: charge = current × time, Q = It

**Spec 2.16** — know that electric current in solid metallic conductors is a flow of negatively charged electrons

**Spec 2.17** — understand why current is conserved at a junction in a circuit

### 2 · First-principles concept

Current is charge on the move. One ampere is one coulomb of charge passing a point each second: I = Q ÷ t. In a solid metal, the charge carriers are **electrons**, which are negatively charged and drift in the opposite direction to conventional current.

Voltage drives the current; resistance opposes it. V = IR links the three quantities. At a junction, charge cannot pile up or disappear, so the current entering equals the total current leaving. This is **conservation of charge**.

### 3 · Sub-category deep dive

**Charge and current:**

Q = It

- Q in coulombs (C)
- I in amperes (A)
- t in seconds (s)

**Ohm's law:**

V = IR

- V in volts (V)
- I in amperes (A)
- R in ohms (Ω)

**Worked example:** a current of 0.40 A flows for 2.5 minutes. Calculate the charge that passes.

t = 2.5 × 60 = 150 s  
Q = It = 0.40 × 150 = **60 C**

**Worked example:** a 12 Ω resistor carries 0.50 A. Calculate the voltage across it.

V = IR = 0.50 × 12 = **6.0 V**

**Electron flow:** in a metal, electrons are free to move between positive ions. When a voltage is applied, electrons drift towards the positive terminal. Conventional current is defined as the flow of positive charge, so it points in the opposite direction to electron drift. The drift speed is small (often less than a millimetre per second), but the electric field travels through the wire almost instantly, so lamps light immediately.

**Conservation at a junction:** the current entering a junction equals the sum of the currents in the branches leaving it. For a junction with one incoming current I and two outgoing currents I₁ and I₂:

I = I₁ + I₂

This is conservation of charge: charge does not accumulate at the junction. It is also the basis of Kirchhoff's current law.

### 4 · Mandatory mark-scheme keywords

- **current is the rate of flow of charge**, **I = Q ÷ t**
- **charge = current × time**, **Q = It**
- **voltage = current × resistance**, **V = IR**
- **electrons**, **negatively charged**, **opposite to conventional current**
- **conservation of charge**, **current entering = current leaving**
- **junction**, **sum of currents**

### 5 · Examiner report warnings

<div class="callout trap" markdown="1">
<p class="callout-title">Why students lose marks here</p>

- **Saying electrons travel at the speed of light.** The drift velocity is small; the electric field and the energy transfer propagate quickly.
- **Drawing conventional current in the same direction as electron flow.** Conventional current is opposite to electron flow.
- **Forgetting to convert time to seconds.** Q = It needs seconds; minutes must be multiplied by 60.
- **Confusing charge and current.** Charge is in coulombs; current is in amperes.
- **Saying current is “used up” at a junction.** Charge is conserved; the currents split but the total is unchanged.
- **Using V = IR when the component is not ohmic.** The equation still defines resistance at that point, but the resistance may change with temperature.

</div>

### 6 · Hard past-paper walkthrough

<div class="callout hard" markdown="1">
<p class="callout-title">Hard Question Walkthrough — junction and charge (5 marks)</p>

**Question:** A current of 1.2 A enters a junction. One branch carries 0.45 A. Calculate the current in the other branch and the charge that passes through the junction in 30 s.

**How to think:**

1. Apply conservation of charge at the junction.
2. Subtract the known branch current.
3. Use Q = It for the total charge.

**Full-mark answer:**

I = I₁ + I₂  
1.2 = 0.45 + I₂  
I₂ = **0.75 A**

Q = It = 1.2 × 30 = **36 C**

The charge entering the junction in 30 s is 36 C; the same total charge leaves through the two branches.

**Trap answers that score 0:**

- I₂ = 1.2 + 0.45 = 1.65 A — added instead of subtracting.
- Q = 0.45 × 30 — used only one branch when the question asks about the junction.
- Q = 1.2 ÷ 30 = 0.040 C — divided instead of multiplying.

</div>

<div class="callout vocab" markdown="1">
<p class="callout-title">Complex Words Decoded — 2.13–2.17</p>

| Word | Plain meaning | Example |
|---|---|---|
| **Charge** | Quantity of electricity, in coulombs | 36 C |
| **Conventional current** | Flow of positive charge from + to − | Opposite to electron flow |
| **Drift velocity** | Average speed of electrons along a wire | Less than 1 mm/s |
| **Junction** | Point where a circuit splits | Currents add to the total |
| **Ohmic conductor** | Component with constant resistance | Metal wire at fixed temperature |

</div>

## 2.18–2.19 Parallel voltage and series circuit calculations {1P}

**Spec 2.18** — know that the voltage across two components connected in parallel is the same

**Spec 2.19** — calculate the currents, voltages and resistances of two resistive components connected in a series circuit

### 2 · First-principles concept

In a parallel circuit, both components are connected directly across the same two points of the supply, so they must have the same voltage across them. In a series circuit, the components share the supply voltage, and the same current passes through both.

These two rules, together with V = IR, let you solve any two-component series circuit: find the total resistance, find the current, then use that current to find each voltage.

### 3 · Sub-category deep dive

**Parallel voltage:**

V₁ = V₂ = V_supply

This is why domestic appliances are wired in parallel: each receives the full 230 V.

**Series rules:**

- I₁ = I₂ = I
- V_supply = V₁ + V₂
- R_total = R₁ + R₂

**Worked example:** a 4.0 Ω resistor and a 6.0 Ω resistor are connected in series to a 10 V supply. Calculate the current and the voltage across each resistor.

R_total = 4.0 + 6.0 = **10 Ω**  
I = V ÷ R_total = 10 ÷ 10 = **1.0 A**  
V₄ = IR = 1.0 × 4.0 = **4.0 V**  
V₆ = 1.0 × 6.0 = **6.0 V**  
Check: 4.0 + 6.0 = 10 V ✓

**Worked example with an unknown resistance:** a 3.0 Ω resistor and an unknown resistor are in series across a 12 V supply. The voltage across the 3.0 Ω resistor is 4.5 V. Find the current and the unknown resistance.

I = V ÷ R = 4.5 ÷ 3.0 = **1.5 A**  
Voltage across unknown = 12 − 4.5 = **7.5 V**  
R = V ÷ I = 7.5 ÷ 1.5 = **5.0 Ω**

**Ratio shortcut:** in a series circuit, the larger resistance takes the larger share of the voltage. The voltage ratio equals the resistance ratio: V₁ ÷ V₂ = R₁ ÷ R₂.

### 4 · Mandatory mark-scheme keywords

- **voltage across parallel components is the same**
- **series: same current**, **voltages add**, **resistances add**
- **R_total = R₁ + R₂**
- **V = IR**, **I = V ÷ R**
- **sum of voltages equals supply voltage**
- **larger resistance takes larger share of voltage**

### 5 · Examiner report warnings

<div class="callout trap" markdown="1">
<p class="callout-title">Why students lose marks here</p>

- **Adding voltages in parallel.** Parallel branches have the same voltage; do not add them.
- **Using the supply voltage across one series resistor.** The supply voltage is shared; use V = IR for each resistor.
- **Forgetting to find the total resistance first.** Adding the resistances is the quickest route to the current.
- **Mixing the current and voltage in V = IR.** Use the voltage across that component and the current through it.
- **Not checking that the voltages sum to the supply.** A quick check catches most arithmetic errors.
- **Assuming equal resistors share voltage unequally.** Equal resistances share the voltage equally.

</div>

### 6 · Hard past-paper walkthrough

<div class="callout hard" markdown="1">
<p class="callout-title">Hard Question Walkthrough — two-resistor series circuit (5 marks)</p>

**Question:** A 2.0 Ω resistor and a 6.0 Ω resistor are in series with a 12 V battery. Calculate the total resistance, the current, and the voltage across the 6.0 Ω resistor. State the voltage across the 2.0 Ω resistor.

**How to think:**

1. Add the resistances.
2. Use I = V ÷ R_total.
3. Use V = IR for the 6.0 Ω resistor.
4. Subtract from 12 V for the other resistor.

**Full-mark answer:**

R_total = 2.0 + 6.0 = **8.0 Ω**  
I = 12 ÷ 8.0 = **1.5 A**  
V₆ = 1.5 × 6.0 = **9.0 V**  
V₂ = 12 − 9.0 = **3.0 V** (check: 1.5 × 2.0 = 3.0 V ✓)

**Trap answers that score 0:**

- I = 12 ÷ 6.0 = 2.0 A — ignored the 2.0 Ω resistor.
- V₆ = 12 V — assumed the whole supply voltage is across one resistor.
- V₂ = 12 − 6.0 = 6.0 V — subtracted a resistance from a voltage.

</div>

<div class="callout vocab" markdown="1">
<p class="callout-title">Complex Words Decoded — 2.18–2.19</p>

| Word | Plain meaning | Example |
|---|---|---|
| **Parallel** | Components across the same two points | Both have 230 V |
| **Series** | Components in one line | Same current through both |
| **Total resistance** | Sum of series resistances | 8.0 Ω |
| **Voltage share** | Portion of supply voltage across a component | 9.0 V across 6 Ω |
| **Potential difference** | Another name for voltage | 12 V supply |

</div>

## 2.20–2.21 Voltage, energy and charge {1P}

**Spec 2.20** — know that: • voltage is the energy transferred per unit charge passed • the volt is a joule per coulomb

**Spec 2.21** — know and use the relationship between energy transferred, charge and voltage: energy transferred = charge × voltage, E = QV

### 2 · First-principles concept

Voltage is the energy carried by each coulomb. A 12 V battery gives 12 joules of energy to every coulomb that passes through it. When that coulomb passes through a component, it transfers that energy to the component.

The definition is the equation: V = E ÷ Q, so E = QV. The unit follows directly: one volt is one joule per coulomb.

### 3 · Sub-category deep dive

**Definitions:**

- Voltage (potential difference) = energy transferred ÷ charge passed.
- 1 V = 1 J/C.

**Energy equation:**

E = QV

- E in joules (J)
- Q in coulombs (C)
- V in volts (V)

**Worked example:** a charge of 20 C passes through a 12 V lamp. Calculate the energy transferred.

E = QV = 20 × 12 = **240 J**

**Worked example:** a 6.0 V battery transfers 180 J of energy. Calculate the charge that passed.

Q = E ÷ V = 180 ÷ 6.0 = **30 C**

**Linking to current:** since Q = It, substituting into E = QV gives E = IVt. The two equations are the same physics in different variables.

**Energy per coulomb in a series circuit:** the supply gives energy to the charge; each component removes some. The sum of the energy transferred in each component equals the energy supplied. This is consistent with the voltages adding in series.

**Voltage across a component:** a 6 V lamp transfers 6 J of energy for every coulomb that passes through it. A 12 V lamp transfers twice as much energy per coulomb.

### 4 · Mandatory mark-scheme keywords

- **voltage is energy transferred per unit charge**
- **one volt = one joule per coulomb**, **1 V = 1 J/C**
- **energy transferred = charge × voltage**, **E = QV**
- **charge passed**, **coulomb**, **joule**
- **E = IVt is equivalent because Q = It**

### 5 · Examiner report warnings

<div class="callout trap" markdown="1">
<p class="callout-title">Why students lose marks here</p>

- **Defining voltage as “the push” or “the power”.** The mark is for energy transferred per unit charge.
- **Confusing voltage with energy.** A 12 V supply does not contain 12 J; it gives 12 J to each coulomb.
- **Using E = QV with Q in electrons.** Convert to coulombs; one electron has a charge of about 1.6 × 10⁻¹⁹ C.
- **Forgetting that E = QV and E = IVt are equivalent.** Use whichever matches the data given.
- **Mixing up the unit of charge and the unit of current.** Charge is in coulombs, current in amperes.

</div>

### 6 · Hard past-paper walkthrough

<div class="callout hard" markdown="1">
<p class="callout-title">Hard Question Walkthrough — energy per charge (4 marks)</p>

**Question:** A battery transfers 3600 J of energy when a charge of 300 C passes through it. Calculate the voltage of the battery and state what this voltage means.

**How to think:**

1. Rearrange E = QV to V = E ÷ Q.
2. Substitute and calculate.
3. Interpret the answer as energy per coulomb.

**Full-mark answer:**

V = E ÷ Q = 3600 ÷ 300 = **12 V**

This means the battery transfers **12 J of energy to every coulomb** of charge that passes through it.

**Trap answers that score 0:**

- 3600 × 300 = 1 080 000 V — multiplied instead of dividing.
- “12 J” — the question asks for voltage, and the unit must be volts.
- “12 C” — confused charge with voltage.

</div>

<div class="callout vocab" markdown="1">
<p class="callout-title">Complex Words Decoded — 2.20–2.21</p>

| Word | Plain meaning | Example |
|---|---|---|
| **Potential difference** | Energy transferred per unit charge | 12 V |
| **Coulomb** | Unit of charge | 300 C |
| **Joule** | Unit of energy | 3600 J |
| **Per unit charge** | For each coulomb | 12 J/C |
| **Equivalence** | Two equations describe the same relationship | E = QV and E = IVt |

</div>

## 2.22P–2.28P Electrostatics {2P}

**Spec 2.22P** — identify common materials that are electrical conductors or insulators, including metals and plastics

**Spec 2.23P** — practical: investigate how insulating materials can be charged by friction

**Spec 2.24P** — explain how positive and negative electrostatic charges are produced on materials by the loss and gain of electrons

**Spec 2.25P** — know that there are forces of attraction between unlike charges and forces of repulsion between like charges

**Spec 2.26P** — explain electrostatic phenomena in terms of the movement of electrons

**Spec 2.27P** — explain the potential dangers of electrostatic charges, e.g. when fuelling aircraft and tankers

**Spec 2.28P** — explain some uses of electrostatic charges, e.g. in photocopiers and inkjet printers

### 2 · First-principles concept

Matter contains positive protons and negative electrons. Normally the charges balance. **Charging by friction** transfers electrons from one material to another: the material that loses electrons becomes positive; the material that gains them becomes negative. Only electrons move; protons stay in the nuclei.

Charged objects exert forces: like charges repel, unlike charges attract. These forces act at a distance and can be strong enough to cause sparks, attract dust or deflect a fine jet of water.

### 3 · Sub-category deep dive

**Conductors and insulators:**

| Type | Behaviour | Examples |
|---|---|---|
| Conductor | Electrons free to move; charge spreads over the surface | Metals, graphite, salt solution |
| Insulator | Electrons tightly bound; charge stays where it is | Plastic, rubber, glass, dry air |

**Practical 2.23P — charging by friction:**

1. Rub a polythene rod with a dry cloth.
2. Bring the rod near a negatively charged gold-leaf electroscope (or near a thin stream of water).
3. Observe the deflection or the deflection of the water jet.
4. Rub a perspex rod with a different cloth and compare; the two rods should attract each other if they carry opposite charges.

Safety: the rods are insulators, so the charge stays on them; avoid touching the charged end.

**Explaining the signs:** the cloth and rod have different abilities to hold electrons. Rubbing transfers electrons from one to the other. The rod that gains electrons becomes negative; the one that loses electrons becomes positive. The total charge is conserved.

[[FIG:assets/figures/fig_02_electrostatic_charging.jpg|**Charging by friction is electron transfer.** Before rubbing, both materials are neutral. Rubbing transfers electrons from one material to the other. The material that gains electrons becomes negative; the one that loses electrons becomes positive. The two panels show the two possible directions of transfer. The charges are equal and opposite because charge is conserved, not created. *Source: OpenStax Physics (high school), Ch. 18, CC BY 4.0.*]]

**Forces:** unlike charges attract; like charges repel. The force decreases as the distance between the charges increases.

[[FIG:assets/figures/fig_02_radial_field.jpg|**Radial electric field around a point charge.** The field lines point away from a positive charge and the spacing increases with distance, showing that the force weakens as the charges move apart. *Source: OpenStax College Physics 2e, Ch. 18, CC BY-NC-SA 4.0.*]]

**Electrostatic phenomena:**

- A charged balloon attracts neutral scraps of paper because the balloon polarises the paper: it repels electrons to one side and attracts the opposite charge.
- A charged comb attracts a thin stream of water for the same reason.
- Lightning is a huge electrostatic discharge between clouds and the ground.
- A charged person can get a small shock when touching a metal door handle.

**Dangers:**

- **Fuel tankers and aircraft:** fuel flowing through pipes can become charged. A spark could ignite fuel vapour. Tankers and aircraft are bonded and earthed before fuelling so that charge flows safely to the ground.
- **Dust explosions:** charged dust particles can spark in silos.
- **Electronic components:** static discharge can damage microchips; technicians use earthed wrist straps.

**Uses:**

- **Photocopier:** a charged drum attracts toner to charged areas of the image; the toner is transferred to paper and fused with heat.
- **Inkjet printer:** charged ink droplets are deflected by electric fields to the correct position on the page.
- **Electrostatic precipitator:** charged dust particles are attracted to charged plates, removing smoke from power-station emissions.
- **Paint spraying:** charged paint droplets are attracted to the earthed object, reducing waste and giving an even coat.

### 4 · Mandatory mark-scheme keywords

- **conductor**, **insulator**, **free electrons**
- **charging by friction**, **transfer of electrons**
- **gain of electrons → negative**, **loss of electrons → positive**
- **like charges repel**, **unlike charges attract**
- **bonded and earthed**, **spark**, **fuel vapour**
- **photocopier**, **inkjet printer**, **electrostatic precipitator**

### 5 · Examiner report warnings

<div class="callout trap" markdown="1">
<p class="callout-title">Why students lose marks here</p>

- **Saying protons move when a rod is rubbed.** Only electrons are transferred; protons are fixed in the nuclei.
- **Saying “like charges attract”.** Like charges repel; unlike charges attract.
- **Saying friction “creates charge”.** Charge is conserved; friction transfers electrons from one material to another.
- **Forgetting to earth a tanker before fuelling.** The mark is for providing a path for charge to flow to the ground, preventing a spark.
- **Describing an insulator as a material that “cannot be charged”.** Insulators can be charged by friction; the charge just cannot flow through them.
- **Giving a use without the mechanism.** “Photocopier” alone is not enough; explain the charged toner or drum.

</div>

### 6 · Hard past-paper walkthrough

<div class="callout hard" markdown="1">
<p class="callout-title">Hard Question Walkthrough — charging and danger (5 marks)</p>

**Question:** A polythene rod is rubbed with a woollen cloth. Explain how the rod becomes charged and why fuel tankers are earthed during refuelling.

**How to think:**

1. State which particles are transferred.
2. State the sign of the rod's charge.
3. Explain the danger of a spark.
4. Explain how earthing prevents it.

**Full-mark answer:**

Rubbing transfers electrons from the cloth to the polythene rod. The rod gains electrons, so it becomes negatively charged. The cloth loses electrons, so it becomes positively charged.

When fuel flows through pipes, friction can transfer charge and build up a large electrostatic charge. If a spark jumps between the tanker and the ground, it could ignite the fuel vapour. Earthing the tanker provides a low-resistance path for the charge to flow safely to the ground, so charge cannot build up and no spark is produced.

**Trap answers that score 0:**

- “The rod gains protons.” — Protons do not move.
- “The rod becomes positive because it is rubbed.” — The sign depends on which material gains electrons.
- “Earthing makes the fuel safe.” — It does not change the fuel; it prevents charge buildup.

</div>

<div class="callout vocab" markdown="1">
<p class="callout-title">Complex Words Decoded — 2.22P–2.28P</p>

| Word | Plain meaning | Example |
|---|---|---|
| **Electrostatic** | Related to stationary electric charge | Charged rod |
| **Friction** | Rubbing that transfers electrons | Rod and cloth |
| **Earthing** | Connecting to the ground to remove charge | Fuel tanker |
| **Polarisation** | Separation of charge within a neutral object | Charged balloon attracts paper |
| **Precipitator** | Device that uses charge to remove dust from gas | Power-station chimney |

</div>
