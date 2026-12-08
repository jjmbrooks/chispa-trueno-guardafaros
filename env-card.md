# Tarjeta del entorno: Chispa y Trueno: guardafaros

Entorno determinista con ticks de 50 ms (contrato de la plantilla timing-arcade de Game-Anything).
- **Observación pública:** nivel, modo, tick, rapidez del rotor, aguja, luz, polo más cercano y su fase respecto a la bobina, racha, puntos, metas del nivel, ráfaga y mejoras.
- **Acciones:** `act` (impulso), `wait` (un tick), `next`, `retry`, `up-vueltas`, `up-iman`, `up-engrane`.
- **Dificultades:** 0, 1, 2 (ventana más ancha o más estrecha y fricción).
- **Verificador:** éxito cuando se encienden los 3 niveles y se suelta la manivela.
- **Capacidad:** mantener el rotor girando impulsando en el momento justo.
- **Línea base informada:** `agents/informed.mjs`.
