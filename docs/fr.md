# Vera

Pilotez votre box Vera Z-Wave depuis Gladys : lumières, prises, capteurs, serrures, thermostats et scènes. Tout reste sur votre réseau local : ni compte, ni cloud.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Vera** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

- **Adresse de la box** : l'adresse IP ou le nom d'hôte de votre box Vera (donnez-lui une adresse fixe dans votre routeur).
- **Port** : 3480 sur toutes les box Vera.
- **Unité de température de la box** : l'unité réglée dans Vera. Gladys reçoit des degrés Celsius.
- **Intervalle de rafraîchissement** : fréquence de lecture de la box (30 s par défaut, 5 s minimum).

Enregistrez, puis utilisez **Tester la connexion à la box**. Ouvrez la liste des appareils de l'intégration pour ajouter ceux qui ont été trouvés.

## Utilisation

| Appareil Vera                                     | Dans Gladys                                                      |
| ------------------------------------------------- | ---------------------------------------------------------------- |
| Variateur                                         | Lumière : marche/arrêt, luminosité, puissance                    |
| Interrupteur / prise                              | Interrupteur : marche/arrêt, puissance et énergie si disponibles |
| Capteur de mouvement, de porte ou de fenêtre      | Capteur de mouvement ou d'ouverture                              |
| Serrure                                           | Serrure (verrouillée = 1)                                        |
| Thermostat                                        | Température et température cible                                 |
| Capteur de température, d'humidité, de luminosité | Capteur correspondant                                            |
| Scène                                             | Interrupteur : l'allumer lance la scène                          |

Le niveau de batterie est ajouté quand la box le fournit. La box est lue périodiquement ; les commandes s'appliquent tout de suite.

## Scènes et tableaux de bord

**Déclencheurs** : _Capteur déclenché_ (mouvement, porte ou fenêtre, filtre par appareil) et _Serrure modifiée_ (filtre par appareil et nouvel état).

**Actions** : _Lancer une scène Vera_ (par nom ou numéro) et _Rafraîchir depuis la box Vera_.

**Widget** : _Box Vera_ affiche la connexion, les lumières allumées, les serrures verrouillées, les capteurs déclenchés et un bouton pour les premières scènes.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez un ticket sur le [dépôt GitHub](https://github.com/gboulvin/gladys-vera/issues).
