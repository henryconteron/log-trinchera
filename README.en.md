# Trench log

[Español](README.md) · English

A web tool to draw a paleoseismic trench log on a phone, in the field: units, contacts, faults, colluvial wedges, dating samples and event horizons, on a grid in metres and at true scale. It exports the figure (PDF, SVG, PNG) and sends event ages and displacements to the [paleoseismic calculator](https://henryconteron.github.io/calculadora-paleosismica/).

Page: https://henryconteron.github.io/log-trinchera/

**The interface is in Spanish.** The table below gives the English name of each section.

| On screen | Meaning | What you get |
|---|---|---|
| El dibujo | Drawing | The wall, drawn with a finger, at scale |
| Las capas | Units | Stratigraphic order, from youngest to oldest |
| Las muestras | Samples | Calendar age range of each unit, in cal yr BP |
| Los sismos | Events | Event horizons, evidence quality, age brackets and an OxCal model |
| El desplazamiento | Displacement | Vertical separation and net slip per event |
| Datos y foto | Data and photo | Trench data and a background photo tied to two control points |
| Exportar | Export | Figure, project file, CSV and OxCal code |
| Cómo se calcula | How it works | Equations, conventions, limits and references |

*Más detalle* opens the full section and *Menos detalle* goes back to the card. *Ver el informe* builds the report. *Abrir un ejemplo* loads an example.

## What it does

- Touch drawing: vertices or freehand lines, pinch to zoom, snapping to vertices, lines and grid, undo and redo.
- Units in stratigraphic order with lithology pattern, type (deposit, colluvial wedge, fissure fill, soil…), colour and Munsell code.
- Line styles for locational certainty from FGDC-STD-013-2006 (accurate, approximate, inferred, concealed), a query mark for uncertain identity, and upward fault terminations.
- Each event is defined by the youngest unit it deforms. Its evidence is rated from 0 to 5 with the table in Scharer et al. (2014) and summarised as Obs, Rs, Rm and Ra (Scharer et al., 2007).
- Event ages bracketed by the samples below and above (calibrated radiocarbon, luminescence, other), with a warning when they are inverted, and an OxCal sequence model (Lienkaemper and Bronk Ramsey, 2009). It also compares, inside the page, how far each event age moves under three assumptions about the faulted layer.
- Displacement per event from the vertical separation of markers of different age, and net slip from the fault dip.
- Figure at 1:10 to 1:100 with legend and scale bar; project in `.json` (photo included), samples and events in `.csv`, and the `.oxcal` model.
- Works offline and stores everything in the browser. Nothing is sent to a server.

Ages typed by hand accept `1200-1350`, `1280 ± 40`, `1797 d.C.` or `AD 1797`, `300 a.C.` or `300 BC`, and `0.8 ka`. Results are in years before 1950. Write thousands without a separator.

## Limits

The tool does not interpret the trench. It keeps units, events and samples linked and makes the criteria explicit. The age bracket of an event is a conservative envelope of the 2σ ranges, not a probability distribution; use the OxCal model for that. The card sketch and the report section are schematic; only the wall drawing is at scale.

## Tests, citation and contributions

Tests run with Node 22 and Chrome; the commands are in [CONTRIBUTING.md](CONTRIBUTING.md). Citation data are in [CITATION.cff](CITATION.cff). Issues in English are welcome. Issues are public, so please leave out coordinates you do not want to share.

[MIT license](LICENSE).
