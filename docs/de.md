# Vera

Steuern Sie Ihren Vera-Z-Wave-Hub über Gladys: Lichter, Steckdosen, Sensoren, Schlösser, Thermostate und Szenen. Alles bleibt in Ihrem lokalen Netzwerk: kein Konto, keine Cloud.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Vera** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: die Integration erscheint in der Liste.

## Konfiguration

- **Hub-Adresse**: IP-Adresse oder Hostname Ihres Vera-Hubs (vergeben Sie ihm im Router eine feste Adresse).
- **Port**: 3480 bei jedem Vera-Hub.
- **Temperatureinheit des Hubs**: die in Vera eingestellte Einheit. Gladys erhält Celsius.
- **Aktualisierungsintervall**: wie oft der Hub gelesen wird (standardmäßig 30 s, mindestens 5 s).

Speichern Sie und nutzen Sie dann **Verbindung zum Hub testen**. Öffnen Sie die Geräteliste der Integration, um die gefundenen Geräte hinzuzufügen.

## Verwendung

| Vera-Gerät                          | In Gladys                                              |
| ----------------------------------- | ------------------------------------------------------ |
| Dimmer                              | Licht: Ein/Aus, Helligkeit, Leistung                   |
| Schalter / Steckdose                | Schalter: Ein/Aus, Leistung und Energie falls gemeldet |
| Bewegungs-, Tür- oder Fenstersensor | Bewegungs- oder Öffnungssensor                         |
| Schloss                             | Schloss (verriegelt = 1)                               |
| Thermostat                          | Temperatur und Zieltemperatur                          |
| Temperatur-, Feuchte-, Lichtsensor  | Passender Sensor                                       |
| Szene                               | Schalter: Einschalten führt die Szene aus              |

Der Batteriestand wird hinzugefügt, wenn der Hub ihn meldet. Der Hub wird regelmäßig gelesen; Befehle wirken sofort.

## Szenen und Dashboards

**Auslöser**: _Sensor ausgelöst_ (Bewegungs-, Tür- oder Fenstersensor, Filter nach Gerät) und _Schloss geändert_ (Filter nach Gerät und neuem Zustand).

**Aktionen**: _Vera-Szene ausführen_ (per Name oder Nummer) und _Vom Vera-Hub aktualisieren_.

**Widget**: _Vera-Hub_ zeigt die Verbindung, eingeschaltete Lichter, verriegelte Schlösser, ausgelöste Sensoren und eine Taste für die ersten Szenen.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-vera/issues).
