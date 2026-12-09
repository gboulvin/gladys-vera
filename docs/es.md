# Vera

Controle su hub Vera Z-Wave desde Gladys: luces, enchufes, sensores, cerraduras, termostatos y escenas. Todo se queda en su red local: sin cuenta ni nube.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Vera** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

- **Dirección del hub**: la dirección IP o el nombre de host de su hub Vera (asígnele una dirección fija en el router).
- **Puerto**: 3480 en todos los hubs Vera.
- **Unidad de temperatura del hub**: la unidad configurada en Vera. Gladys recibe grados Celsius.
- **Intervalo de actualización**: frecuencia de lectura del hub (30 s por defecto, mínimo 5 s).

Guarde y use **Probar la conexión con el hub**. Abra la lista de dispositivos de la integración para añadir los encontrados.

## Uso

| Dispositivo Vera                       | En Gladys                                                         |
| -------------------------------------- | ----------------------------------------------------------------- |
| Regulador                              | Luz: encendido/apagado, brillo, potencia                          |
| Interruptor / enchufe                  | Interruptor: encendido/apagado, potencia y energía si se informan |
| Sensor de movimiento, puerta o ventana | Sensor de movimiento o de apertura                                |
| Cerradura                              | Cerradura (cerrada = 1)                                           |
| Termostato                             | Temperatura y temperatura objetivo                                |
| Sensor de temperatura, humedad, luz    | Sensor correspondiente                                            |
| Escena                                 | Interruptor: encenderlo ejecuta la escena                         |

El nivel de batería se añade cuando el hub lo informa. El hub se lee periódicamente; los comandos se aplican al instante.

## Escenas y paneles

**Disparadores**: _Sensor activado_ (movimiento, puerta o ventana, filtro por dispositivo) y _Cerradura modificada_ (filtro por dispositivo y nuevo estado).

**Acciones**: _Ejecutar una escena Vera_ (por nombre o número) y _Actualizar desde el hub Vera_.

**Widget**: _Hub Vera_ muestra la conexión, las luces encendidas, las cerraduras cerradas, los sensores activados y un botón para las primeras escenas.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abra un issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-vera/issues).
