# Bahnlinien zeichnen · Version 3.8.4

Unter Spielfelder das Verkehrsmittel Bahn wählen. Die App wechselt zum Zeichnen. Start und Ziele in der Karte anklicken oder die Stationen nacheinander über die Namenssuche wählen. Esc beendet eine Route.

Beim Kartenklick wird im gewählten Netz die nächste Station im Umkreis von 1,5 km verwendet. Bei dicht beieinanderliegenden Stationen den Namen kontrollieren. Für eine bestimmte Streckenführung Zwischenhalte anklicken. Der Modus «Einzelner Abschnitt» übernimmt mit einem Klick den nächsten kartierten Abschnitt innerhalb von 400 m. Jeder Abschnitt lässt sich separat löschen.

Die App berechnet Wege anhand der Netzgeometrie mit einem Zuschlag für mögliche Umstiege. Umsteigeverbindungen sind aus Stationsnamen und Nähe abgeleitet. Fusswege zwischen den Gleisen werden nicht gezeichnet. Die App überprüft keine Fahrpläne, Haltemuster, Betriebszeiten oder aktuellen Sperrungen. Die Kilometrierungsachsen sind keine Darstellung jedes einzelnen Parallelgleises. Die Verfügbarkeit hängt vom Datenstand ab.

## Daten und Bearbeitung

Quelle ist das Bundesamt für Verkehr (BAV). Die abgeleiteten Daten sind in bahnnetz.mjs enthalten. Die App lädt sie erst bei der Wahl von Bahn. Für die Streckenberechnung braucht sie keine externe Routing-API.

- [Schienennetz](https://data.geo.admin.ch/api/stac/v1/collections/ch.bav.schienennetz/items) mit 3486 Netzsegmenten von 56 Infrastrukturbetreibern
- [Haltestellen des öffentlichen Verkehrs](https://data.geo.admin.ch/api/stac/v1/collections/ch.bav.haltestellen-oev/items)
- [Seilbahnen mit Bundeskonzession](https://data.geo.admin.ch/api/stac/v1/collections/ch.bav.seilbahnen-bundeskonzession/items) mit 653 Anlagen
- [Nutzungsbedingungen mit Quellenangabe](https://opendata.swiss/terms-of-use/#terms_by)

Die Geometrien wurden in LV95 auf Meter gerundet. Einige Abschnitte wurden für zusätzliche Halte unterteilt. Insgesamt stehen 4203 Teilstücke zur Verfügung. Bei einer Weiterverwendung der Bahnlinien bitte das BAV als Quelle angeben.
