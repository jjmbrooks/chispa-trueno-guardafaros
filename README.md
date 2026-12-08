# Chispa y Trueno: guardafaros

Arcade de ritmo para celular, en español, sobre **inducción electromagnética**. Es para la clase *Del Átomo al Universo* de Prepa 42 y se juega en pareja en un solo celular (unos 10 minutos).

**Jugar:** https://jjmbrooks.github.io/chispa-trueno-guardafaros/

## La historia
Pasó el huracán y el faro de la Costa Grande se quedó sin luz. Chispa y Trueno, dos robots guardafaros, tienen un generador de manivela: un imán que gira junto a una bobina. Toquen **¡IMPULSO!** justo cuando un polo del imán pasa por la bobina: el rotor gira más rápido, la aguja se dispara y el faro brilla.

## Niveles
1. **Aguja detective**: cuando un polo se acerca a la bobina, la aguja va a un lado; cuando se aleja, va al otro (con el S pasa al revés). Cada paso de un polo da un vaivén de ida y vuelta. Con el rotor quieto, la aguja se queda en el centro: lo que produce corriente es el cambio.
2. **Más corriente**: enciendan 3 LED, como en una linterna de manivela. En la pausa de taller elijan más vueltas de bobina, un imán más fuerte o un engrane rápido.
3. **Apagón en el faro**: las ráfagas frenan el rotor y la pareja se turna. Al final sueltan la manivela: el rotor se detiene y el faro se apaga. No hay energía gratis.

Rachas, «¡perfecto!» y un récord por celular. Si se acaba el tiempo, se reintenta el nivel con una ventana un poco más ancha.

## Privacidad
- Sin registro y sin rastreo. No hace llamadas a internet: todo viene en el sitio.
- El nombre solo se usa para dibujar la tarjeta en el celular; no se guarda ni se envía.
- El mejor puntaje se guarda solo en ese celular (`localStorage`).
- La tarjeta se comparte con el menú del celular (WhatsApp) o se descarga como imagen.

## Cómo se hizo
Con el flujo de [Game-Anything](https://github.com/HKUDS/Game-Anything) (MIT): contrato de requisitos congelado (`requirements.json`, `brief.md`), `ga init --adopt` con la plantilla de género **timing-arcade** (tema *zero-cross*) y el paquete de estilo **Bold Comic**, reglas con fuentes en `design/knowledge.json` y entorno para agentes en `ga.json`.

Probar en local: `npx ga serve .` o cualquier servidor estático, y abrir `game/index.html`.

## Créditos y licencias
- Código: MIT (`LICENSE`).
- Partes de la plantilla y el estilo: Game-Anything de HKUDS, MIT.
- Tipografía Anton: SIL OFL 1.1 (`OFL.txt`).
- Arte y sonido CC0 del paquete Bold Comic: Kenney.
Detalle en `THIRD_PARTY.md`.
