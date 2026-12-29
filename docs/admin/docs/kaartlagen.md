Kaartlagen zijn de datasets die binnen Atlas ontsloten worden.
Kaartlagen kunnen worden toegevoegd aan Atlas en/of aan één of meerdere kaarten.

Klik op Nieuwe laag in het kaartlagen scherm om een nieuwe kaartlaag aan te maken.  
Vul de drie velden in en klik daarna op Opslaan en openen om de nieuwe kaartlaag te configureren.

- **Titel** is het veld dat getoond gaat worden in het kaartlagenmenu van Atlas. De invoer mag geen 'speciale' tekens bevatten.
- [**Categorie**](categorie.md) is de groep waaronder de kaartlaag zichtbaar zal zijn in het kaartlagenmenu van Atlas. Kies hier vanuit het pull-down menu een hoofdcategorie of subcategorie.
- [**Bron**](bronnen.md) is een eerder aangemaakt endpoint waarvanuit de laag geserveerd wordt. Dit kan vanuit een eigen Geoserver zijn maar ook een externe bron.

<img src="../images/configureer_nieuwe_kaartlaag.png" alt="Kaart Toevoegen" width="700"/>

In het kaartlaagmenu kunnen nu de overige kaartlaagsettings ingevuld worden.

### Algemene gegevens

Onder algemene gegevens van de kaartlaag kent Atlas diverse velden, dat zijn de volgende:

- **Titel**
- **Kort kenmerk:** (Een uniek ID dat de layer onderscheid van andere. Wordt gebruikt als slug voor betreffende kaartlaag.
- **Categorie:** De categorie waar toe de kaartlaag behoort. (selecteer onder welke hoofdcategorie of subcategorie deze kaartlaag komt)
- **Metadataset:** Selecteer optioneel de metadataset die aan deze kaartlaag gekoppeld moet worden. De metadataset bevat alle metadata informatie conform ISO 19115 standaard.
- **Kaartlaag is exporteerbaar**: Met deze optie bepaal je of de data achter de kaartlaag wel of niet exporteerbaar is vanuit de dataweergave. _Standaard_: aan.

### Bron

Onder bron valt de bron informatie van de kaartlaag te configureren, ook hier vallen er weer diverse velden te configureren, dat zijn de volgende:

- **Bron:** Selecteer een bron die je onder [Bronnen](bronnen.md) hebt ingesteld. Als de bron een lijst met laagnamen aanbiedt, kun je daaruit kiezen.
- **Laagnaam:** De naam van de kaartlaag bij de bron, bijvoorbeeld `topp:BAG_Verblijfseenheid` in GeoServer. Neem voor de CRUD-functionaliteit ook de GeoServer-werkruimte op (`topp` in dit voorbeeld). Vul voor **3D Tiles** het pad naar de tileset in, bijvoorbeeld `lod22/tileset.json`.
- **Brontype:** Kies **WMS en WFS**, **WMS**, **WFS**, **WMTS**, **XYZ**, **MVT** of **3D Tiles**. Lagen van het type **WMS en WFS** of **WFS** kunnen ook in het datapaneel verschijnen. WMS, WMTS, MVT en XYZ worden op de kaart getoond. Een 3D Tiles-laag verschijnt alleen in de 3D-weergave en kan daar objectdetails tonen.
- **Projectie:** De projectie waarin de kaartlaag bevraagd wordt. Default: EPSG:28992
- **Server type:** _standaard:_ geoserver

### Weergave

Onder weergave vallen alle standaard weergaveopties voor de kaartlaag te configureren.

- **Transparantie:** Onder het veld transparantie configureer je hoe transparent de kaartlaag is. _Veld eisen_: Dit veld kan een waarde hebben tussen de 0 en 1 en één cijfer achter de komma, bijvoorbeeld: Een waarde van 0.1 is goed, een waarde van 0.21 niet. _Standaard_: 0.9.

- **Is selecteerbaar:** Met het aanzetten van de "is selecteerbaar" optie, zorg je ervoor dat de betreffende kaartlaag selecteerbaar is en je features op deze kaartlaag kan selecteren. _Standaard_: aan.
- **Objecten clusteren:** Groepeert objecten die dicht bij elkaar staan tot één symbool met het aantal objecten. Bij inzoomen worden clusters automatisch opgesplitst. Deze optie is alleen beschikbaar voor een laag met brontype **WFS**. _Standaard_: uit.

!!! warning "Clustering werkt alleen met objecten van het type Point"

    Zorg dat het geometrie-veld expliciet van het type Point is en niet Multipoint.
    Dit moet in ieder geval binnen Geoserver Edit Layer -> Feature type details ingesteld zijn.
    Wanneer een geometrie-veld vanuit de database-tabel al het type Point is dan moet Geoserver dit automatisch overnemen. Bij het aanpassen van een bestaande layer kun je bij Feature Type Details -> Customize attributes aanvinken, daarna kun je via Edit (het potloodje) het veldtype voor het geometrie-veld aanpassen. Klik daarna op opslaan om de wijzigingen te bewaren. Controleer ook of binnen atlas de bron en het brontype bij de kaartlaaginstellingen van het type WFS zijn.  


- **Geselecteerde objecten niet highlighten:** Met het aanzetten van deze optie worden features van deze kaartlaag nog steeds opgehaald en getoond in de detail- en dataweergave, maar niet met de blauwe highlightstijl op de kaart weergegeven. Dit geldt ook wanneer een gebruiker vanuit de lijst-, detail- of dataweergave op **Bekijk** klikt. _Standaard_: uit.
- **Haal detailinformatie als HTML op bij de bron:** Met het aanzetten van de "haal detailinformatie op als HTML bij de bron" optie, zorg je ervoor dat het getFeatureInfo request wat naar betreffende kaartlaag bron wordt gedaan geen JSON-data formaat terugverwacht maar een HTML-data formaat. _Standaard_: uit.
- **Toon laag in detail- en dataweergave:** Met het aanzetten van de "toon laag in detail- en dataweergave" optie zorg je ervoor dat de laag zichtbaar is binnen het detail en dataweergave. _Standaard_: aan.
- **Laag is filterbaar in legenda:** Met het aanzetten van deze optie kunnen gebruikers filteren op de verschillende waarden die in de legenda worden weergegeven. Let op: Deze functie werkt enkel met WMS, WMS-WFS en WFS bronnen die een JSON response ondersteunen. _Standaard_: uit.
- **Kan doorzocht worden:** (maak het mogelijk de laag te bevragen door in de kaart te klikken (popup attriutes) én maak de layer zichtbaar in de zoekfunctie )
- **Toon deze velden:** ([Bij klikken op een object in de kaart, verschijnt een pop-up venster met uitgebreide informatie. Geef in dit veld op welke velden in dit pop-up venster verschijnen. Dit zijn de veldnamen zoals in Geoserver gedefiniëerd. Als dit leeg wordt gelaten worden alle attributen getoond.)ij klikken op een object in de kaart, verschijnt een pop-up venster met uitgebreide informatie. Geef in dit veld op welke velden in het pop-upvenster verschijnen. Dit zijn de veldnamen zoals in Geoserver gedefiniëerd. Als dit leeg wordt gelaten worden alle attributen getoond. _Veld eisen_: Voer een veld per regel in.
- **Doorzoek deze velden:** Geef in dit veld op door welke velden gezocht kan worden, dit zijn de veldnamen zoals in Geoserver gedefiniëerd. Als dit leeg gelaten wordt, worden alle attributen zoekvelden. _Veld eisen_: Voer een veld per regel in.

**Bereik minimum en maximum** kunnen ingevuld worden om een bounding-box te configureren. Dit kan handig zijn wanneer een kaartlaag maar één of een paar objecten toont die dicht bij elkaar liggen, er kan dan direct ingezoomd worden naar dit gebied. Bovendien zal de laag inactief gemaakt worden wanneer de weergave buiten het bereik ligt van de bounding box.
Een geldig RD coördinaat is bijvoorbeeld: _128981.03_

- **Bereik minimum x:** Dit is de X waarde van het coördinaat linksonder. _Veld eisen_: Is een geldig RD coordinaat.
- **Bereik minimum y:** Dit is de Y waarde van het coördinaat linksonder. _Veld eisen_: Is een geldig RD coordinaat.
- **Bereik maximum x:** Dit is de X waarde van het coördinaat rechtsboven. _Veld eisen_: Is een geldig RD coordinaat.
- **Bereik maximum y:** Dit is de Y waarde van het coördinaat rechtsboven. _Veld eisen_: Is een geldig RD coordinaat.

- **Zoomniveau minimum:** Wanneer in het stijlbestand (SLD) [MinScaleDenominator](https://docs.geoserver.org/main/en/user/styling/sld/reference/rules.html) en/of [MaxScaleDenominator](https://docs.geoserver.org/main/en/user/styling/sld/reference/rules.html) geconfigureerd is voor een object, dan is het raadzaam zoomniveau minimum en/of zoomniveau maximum in te vullen.
  Wanneer het zoomniveau wordt ingevuld zal de kaartlaag greyed-out worden wanneer te ver uitgezoomd (minimum) of te ver inzoomd (maximum) is. Wanneer de kaartlaag greyed-out is verschijnt een vergrootglas-icoon naast de kaartlaagnaam. Klikken hierop laat de kaartlaag in- of uitzoomen naar het niveau waar de objecten getoond worden.

Via het "zoomniveau minimum" veld bepaal je wat het minimale zoomniveau is waarbij de objecten binnen de laag niet meer zichtbaar zijn (Hoe verder uitgezoomd wordt, hoe kleiner het zoomniveau). Bijvoorbeeld: een minimaal zoomniveau van 10, zorgt ervoor dat bij een zoomniveau van 9 de objecten niet meer zichtbaar zijn. _Veld eisen_: Numeriek. Nauwkeurigheid: 2 cijfers achter de komma, bijvoorbeeld: 10,55. Wanneer een punt wordt ingegeven, wordt dez automatisch omgezet naar een komma.

- **Zoomniveau maximum:** Via het "zoomniveau maximum" veld bepaal je wat het maximale zoomniveau is waarbij de objecten binnen de laag nog zichtbaar zijn (Hoe verder ingezoomd wordt, hoe groter het zoomniveau). Bijvoorbeeld: een maximaal zoomniveau van 21, zorgt ervoor dat bij een zoomniveau van 22 de objecten niet meer zichtbaar zijn. _Veld eisen_: Numeriek. Nauwkeurigheid: 2 cijfers achter de komma, bijvoorbeeld: 20,55. Wanneer een punt wordt ingegeven, wordt dez automatisch omgezet naar een komma.

!!! info

    Het zoomniveau is dus omgekeerd aan de schaalwaarde. Bij inzoomen wordt de schaal kleiner maar het zoomniveau groter. Dit kan verwarrend zijn bij het configureren van bovenstaande waardes.
    Een handvat:  

    ```

    Zoomniveau MaxScaleDenominator Niveau

    12,96      70000               Regio-overzicht
    14,48      24000               Stadsniveau
    19,5       1000                Straatniveau
    22,34      100                 Huis/perceelniveau

    ```

!!! tip

    De MinScaleDenominator en MaxScaleDenominator waardes komen overeen met de schaallat rechtsonderin het Atlas kaartscherm. Klik eventueel 1x op de schaallat om in de schaalmodus te komen.
    Het zoomniveau kan uit de url gehaald worden:
    https://hostnaam.nl/atlas/@126647.71,501835.21,16.02z/layers=id_mijn_layer/base=achtergrondkaart
    Het zoomniveau staat hier achter de coordinaten, dus 16.02.

- **Stijlnaam voor WMS / WMTS laag:** m verschillende stijlen met één kaartlaag te kunnen gebruiken, kan hier een stijlbestand worden ingevuld. Het stijlbestand waarmee de kaartlaag in Geoserver is geconfigureerd wordt hiermee overruled. Het stijlbestand dat hier wordt ingevuld moet net als het originele stijlbestand op de Geoserver staan.
  Via het veld "Stijlnaam voor WMS / WMTS laag" is het mogelijk om gebruik te maken van een stijl aanwezig op de GeoServer door exact die naam in dit veld op te nemen. _Veld eisen_: Is de stijlnaam zoals op de GeoServer. Hiermee wordt de WFS stijl in Geoserver overruled.

- **Stijl voor WFS / MVT laag:** m verschillende stijlen met één kaartlaag te kunnen gebruiken, kan hier een stijlbestand worden ingevuld. Het stijlbestand waarmee de kaartlaag in Geoserver is geconfigureerd wordt hiermee overruled. Het stijlbestand dat hier wordt ingevuld moet net als het originele stijlbestand op de Geoserver staan.
  Door middel van dit veld kan je de standaard GeoServer stijl overschrijven, de inhoud van dit veld moet opgesteld zijn in het GeoStyler formaat. Via [de GeoStyler website](https://geostyler.github.io/geostyler-demo/) kan je zelf gemakkelijk stijlen maken.

- **Vriendelijke veldnamen:** Met het vriendelijke veldnamen veld kan je ervoor zorgen dat de uiteindelijke veldnamen die in Atlas worden laten zien een andere naam krijgen dan hoe ze binnen GeoServer gedefinieerd staan. Bijvoorbeeld:

```json
{
  {"street_name": "straatnaam", "postc": "Postcode"}
}
```

!!! warning "Waarschuwing"

    Wanneer JSON formaat gekopieerd wordt (bijvoorbeeld bovenstaande code naar Atlas), dan kan de characterset veranderen. Dit zorgt ervoor dat aanhalingstekens niet herkent worden en de code niet geaccepteerd wordt.

!!! info

    Overigens krijgen lowercase veldnamen standaard een hoofdletter binnen Atlas. Een liggend streepje (underscore) wordt omgezet naar een spatie.

- **Templatevelden:** Met templatevelden is het mogelijk om nieuwe velden toe te voegen aan een kaartlaag. Dit kun je bijvoorbeeld gebruiken om een samengesteld veld _adres_ te maken, waarin de velden _straatnaam_ en _huisnummer_ worden samengevoegd. Je gebruikt hiervoor een JSON structuur, waarbij de sleutel de naam van het veld is, en de waarde de template die gerender wordt. Bijvoorbeeld:

```json
{
  "adres": "{{ properties.straatnaam }} {{ properties.huisnummer }}"
}
```

- **Legenda:** Met het "legenda" veld kan je de legenda link die gebruikt wordt binnen Atlas om de uiteindelijke legenda afbeelding voor de kaartlaag op te halen overschrijven. Bijvoorbeeld: https://example.com/picture.jpg, zorgt ervoor dat de legenda afbeelding voor bijbehorende kaartlaag voortaan vanaf deze URL wordt opgehaald. _Veld eisen_: De link moet altijd een link naar een afbeelding zijn, example.com/image kan niet, example.com/image.png kan wel.

- **Zoektermen:** Via het veld "Zoektermen" kun je extra termen opgeven waarop een kaartlaag gevonden kan worden bij gebruik van de zoekfunctie binnen Atlas. Dit is vooral handig wanneer gebruikers verschillende woorden gebruiken voor hetzelfde concept. Bijvoorbeeld: bij een kaartlaag met als titel Scholen kun je de zoektermen onderwijs, educatie en basisschool toevoegen, zodat gebruikers deze kaartlaag ook vinden wanneer ze op die alternatieve termen zoeken. Voeg één zoekterm per regel in.

### Gekoppelde kaarten

Onder **Gekoppelde kaarten** kun je bepalen op welke kaarten deze kaartlaag getoond wordt. Selecteer één of meerdere kaarten om de kaartlaag direct aan die kaarten toe te voegen.

Hiervoor moet de kaartlaag een **categorie** hebben. Atlas gebruikt deze categorie om de kaartlaag op de geselecteerde kaarten onder de juiste hoofd- of subcategorie te plaatsen.

Wanneer de benodigde categorie of subcategorie nog niet bestaat op een geselecteerde kaart, maakt Atlas deze automatisch aan. Wanneer je een kaart uit de selectie verwijdert, wordt de kaartlaag van die kaart verwijderd. Als daardoor een categorie of subcategorie op die kaart leeg wordt, ruimt Atlas deze automatisch op.

Je kunt kaartlagen nog steeds beheren via de instellingen van een kaart zelf. Deze optie is vooral handig wanneer je dezelfde kaartlaag in één keer aan meerdere kaarten wilt toevoegen of verwijderen.

### Tijdlijn

Onder tijdlijn configureer je of een kaartlaag met de tijdlijn gebruikt kan worden.

De tijdlijn gebruikt de WMS-T-standaard. Deze functionaliteit werkt alleen voor kaartlagen van type `WMS` of `WMS_WFS` waarbij de tijdsdimensie in GeoServer correct is ingesteld. Atlas stuurt de gekozen peildatum of periode door met de parameter `TIME`.

| Veld                                | Uitleg                                                                                              | Opmerking                                                                                                                                                                                                                       |
| ----------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tijdlijn**                        | Schakelt de tijdlijn in voor deze kaartlaag.                                                        | Alleen gebruiken voor lagen van type `WMS` of `WMS_WFS` met een correcte tijdsdimensie configuratie in GeoServer. De laag is alleen beschikbaar in de tijdlijn wanneer op de kaart ook de functie **Tijdlijn** is ingeschakeld. |
| **Peildatumweergave**               | Maakt het mogelijk om in de tijdlijn één peildatum te kiezen in plaats van een periode.             | Alleen gebruiken wanneer in GeoServer zowel een startattribuut als een eindattribuut voor de tijdsdimensie is ingesteld.                                                                                                        |
| **Standaardweergave**               | De weergave waarmee de tijdlijn standaard opent voor deze laag.                                     | Standaard: Periode                                                                                                                                                                                                              |
| **Startdatumveld (GeoServer TIME)** | Naam van het WFS-attribuut dat in GeoServer als startdatum voor de TIME-dimensie is geconfigureerd. | Alleen gebruiken wanneer de dataweergave ook in combinatie met de tijdlijnlaag gebruikt moet kunnen worden.                                                                                                                     |
| **Einddatumveld (GeoServer TIME)**  | Naam van het WFS-attribuut dat in GeoServer als einddatum voor de TIME-dimensie is geconfigureerd.  | Alleen gebruiken wanneer de dataweergave ook in combinatie met de tijdlijnlaag gebruikt moet kunnen worden.                                                                                                                     |

Atlas haalt het beschikbare tijdslider bereik automatisch op uit de GeoServer OGC API collectie van de laag. De laag moet daarom een correcte OGC API temporal extent publiceren. Dit bereik bepaalt de grenzen waarbinnen gebruikers in de viewer een start- en einddatum kunnen kiezen.

Atlas leidt het OGC API collection endpoint af van de OWS-bron van de kaartlaag. Daarbij wordt dezelfde host gebruikt als in de OWS-url. Voor niet-geauthenticeerde bronnen vraagt Atlas de collectie op via `/geoserver/ogc/maps/v1/collections/{laagnaam}`. Voor geauthenticeerde bronnen loopt dit via filter-proxy: `/api/ogc/maps/v1/collections/{laagnaam}`. De `{laagnaam}` is de naam van de kaartlaag zoals die in Atlas is ingesteld.

!!! warning "GeoServer dimensies"

    Wanneer in GeoServer alleen een startattribuut voor de tijdsdimensie is geconfigureerd, mag **Peildatumweergave** in Atlas niet worden ingeschakeld. Dat werkt niet goed en geeft onjuiste of lege resultaten. **Peildatumweergave** kan alleen worden gebruikt wanneer in GeoServer zowel een startattribuut als een eindattribuut ingesteld staat.

Er kan in de viewer maar één tijdlijnlaag tegelijk actief zijn. Wanneer een gebruiker een andere tijdlijnlaag selecteert, wordt de eerder geselecteerde tijdlijnlaag uitgezet.

### Toegang

Via toegang valt te regelen wie wel en geen toegang hebben tot het zien van een kaartlaag, ga hier zorgvuldig mee om.

- **Alleen intern zichtbaar:** Wanneer "alleen intern zichtbaar" aan staat, is betreffende kaartlaag alleen beschikbaar binnen de interne omgeving. _Standaard_: aan.
- **Vereis inlog voor deze kaartlaag:** Wanneer "vereis inlog voor deze kaartlaag" aan staat, is betreffende kaartlaag alleen beschikbaar voor personen die zijn ingelogd binnen de Atlas omgeving. Indien je niet ingelogd bent, verschijnt de kaartlaag wel in het overzicht van lagen, maar krijg je de kaartlaag niet te zien en zie je enkel een slotje bij de kaartlaag staan om aan te wijzen dat je moet inloggen.
  - **Ingelogde gebruikers kunnen kaartlaag bewerken:**
    Wanneer deze optie is ingeschakeld, kunnen alle ingelogde gebruikers binnen Atlas objecten op de kaartlaag muteren, dat wil zeggen: **toevoegen**, **bewerken** en/of **verwijderen**. Dit kan via zowel de kaartlaag module als de autorisatie module geregeld worden.

    Wil je dat gebruikers deze acties kunnen uitvoeren, dan zijn er twee mogelijkheden:
    1. **Schakel deze optie in**  
       Hiermee krijgen alle ingelogde gebruikers bewerkingsrechten op de kaartlaag.

    2. **Gebruik schrijfgroepen**  
       In plaats van algemene toegang kun je specifieke gebruikers of groepen schrijfrechten geven via:
       - De instellingen van de **kaartlaag**
       - De instellingen binnen de **autorisatie**-module

    > 💡 Tip: Gebruik schrijfgroepen als je meer controle wilt over wie wijzigingen mag aanbrengen.

- **Lees groepen:** Onder "beschikbare groepen" staat een lijst met groepen die beschikbaar zijn binnen de Atlas omgeving, onder "geselecteerde groepen" staat een lijst met groepen die toegang hebben tot de kaartlaag.
- **Schrijf groepen:** Onder "schrijf groepen" staat een lijst met groepen die beschikbaar zijn binnen de Atlas omgeving, onder "geselecteerde groepen" staat een lijst met groepen die toegang hebben tot het muteren van objecten op de kaartlaag (toevoegen, bewerken en/of verwijderen van objecten).

Let op: het bewerken van objecten is alleen mogelijk als op de kaart waarop de laag wordt afgebeeld de CRUD-functionaliteit is ingeschakeld. Zie ook [CRUD-functionaliteit](crud_functionaliteit.md).

## 3D Tiles configureren

Met een kaartlaag van het type **3D Tiles** toon je bijvoorbeeld 3D-modellen van gebouwen. De bron levert een tileset: een JSON-bestand dat verwijst naar de bestanden met de 3D-objecten.

De instellingen onder [**Toegang**](#toegang) bepalen wie de kaartlaag in Atlas mag zien. Op dit moment mag iedereen nog elke 3D kaartlaag zien in Atlas. Het instellen van toegangsregels heeft hier nog geen effect op.

### Voorbeeld: 3DBAG LoD2.2 toevoegen

1. Ga naar **Bronnen → Nieuwe bron**. Vul `3DBAG` in als **Titel**, `3dbag` als **Kort kenmerk** en `https://data.3dbag.nl/latest/cesium3dtiles/` als **URL**. Klik op **Opslaan en openen** en kies onder **Algemene gegevens** bij **Type bron** voor **3D Tiles**. Laat voor deze openbare bron **Vereis inlog voor deze bron** en **Verstuur authenticatie-informatie naar bron** uit en sla de bron op.
2. Ga naar **Kaartlagen → Nieuwe laag**. Gebruik `3DBAG LoD2.2` als **Titel**, kies een **Categorie**, bijvoorbeeld **Basisregistraties**, en selecteer **3DBAG** bij **Bron**. Klik op **Opslaan en openen**.
3. Kies in de kaartlaag onder **Bron** het **Brontype** **3D Tiles** en vul bij **Laagnaam** handmatig `lod22/tileset.json` in. Atlas vraagt dan `https://data.3dbag.nl/latest/cesium3dtiles/lod22/tileset.json` op. In de demodata staat het veld **Projectie** op `EPSG:4978`; Atlas gebruikt voor de plaatsing van de modellen de informatie uit de tileset. Laat **Servertype** op `geoserver` en **Formaat** op `image/png` staan. De 3D-viewer laadt de tileset rechtstreeks via de opgegeven URL.
4. Zet onder **Weergave** de opties **Is selecteerbaar** en **Toon laag in detail- en dataweergave** aan. Selecteer onder [**Gekoppelde kaarten**](#gekoppelde-kaarten) de kaart waarop je de laag wilt aanbieden. Voeg de laag toe als gewone kaartlaag, niet als basislaag, en sla de wijzigingen op.
5. Open de kaart in de gewone viewer en zet **3DBAG LoD2.2** aan in de lagenlijst. Atlas schakelt naar 3D. Zoom in op een gebouw en klik erop om de beschikbare kenmerken te zien. Als de laag bij het openen van de kaart al aanstaat, gebruik je de knop **3D**.

## Relaties tussen kaartlaag en tabellen

Een kracht van tabellen is dat je ze kan verbinden aan kaartlagen, waardoor je in de detailweergave van een object op een kaartlaag de lijstweergaves van andere tabellen kan tonen. Dit noemen wij ook wel een relatie tussen kaartlaag en tabellen.

Op brede schermen neemt het informatiepaneel de helft van de kaart in. Met **Verklein paneel** maak je meer ruimte voor de kaart. Klik op **Vergroot paneel** om het paneel weer breder te maken.

Als de tabel te breed is, kun je naar links en rechts scrollen. Op de computer kun je hiervoor de schuifbalk boven of onder de tabel gebruiken.

Om de tabel in een groter venster te openen, beweeg je de muis over de tabel en klik je rechtsboven op **Vergroot tabel**. Op je telefoon of tablet is de knop altijd zichtbaar.

Klik in de vergrote tabel bijvoorbeeld bij een adres op **Bekijk details**. Je ziet de adresgegevens dan in hetzelfde venster. Klik bovenaan op de naam van de tabel of van een eerder bekeken object om terug te gaan. Op kleine schermen vind je de overige links onder **…**.

### Het configureren van een relatie

Voeg een nieuwe relatie toe door op "Nieuwe relatie" te drukken. Kies een tabel die je wil koppelen aan de huidige kaartlaag en klik op "Toevoegen". Nu zie je dat er een relatie voor de kaartlaag is toegevoegd. Via het veld "Field Mapping" configureer je welke velden uit de huidige kaartlaag kunnen worden gebruikt om data op te vragen in de gerelateerde tabel.

**Een voorbeeld:**
<img src="../images/gerelateerde-tabel.png" alt="Voorbeeld van geconfigureerde relatie" width="800"/>

In het bovenstaande voorbeeld zie je dat het veld "wijknaam" vanuit de huidige kaartlaag wordt gemapped naar het veld "wijk" van de gerelateerde tabel.

In de gerelateerde tabel kan hierna het veld "wijk" worden gebruiken in het "Lijst endpoint" veld of in het "Lijst CQL filters" veld.

Je kan meerdere field mapping waardes toevoegen, dit object dient geldige JSON te zijn. Bijvoorbeeld:

```json
{
  "wijknaam": "wijk",
  "buurtnaam": "buurt",
  "straatnaam": "straat",
  "nummer": "huisnummer"
}
```

### (Oud) Gekoppelde Data

Met gekoppelde data is het mogelijk om een tabelweergave te tonen met gekoppelde data bij de detailweergave van een feature. Deze data komt uit een OWS bron (WMS/WFS). Denk bijvoorbeeld aan het tonen van alle adressen bij een BAG pand. Het is mogelijk om meerdere tabellen te koppelen bij één punt.

Per tabel zijn er de volgende instellingen:

- _Titel_: de naam van de tabel aan de voorkant
- _Laag_: de naam van de laag in de Geobron
- _URL_: de URL naar de OWS service van de geo-bron (WMS/WFS)
- _Bronsleutel_: het veld waarmee gekoppeld wordt in de bronlaag (de laag die op de kaart toont)
- _Doelsleutel_: het veld waarmee gekoppeld wordt in de doellaag (de laag die getoond wordt in de tabel)
- _Tabel kopjes_: overschrijf de tabel met eigen kopje (optioneel)
- _Toon deze velden_: beperk de tabel met vooringestelde velden. Dit is een lijst met velden, gesplitst door een enter (optioneel)
- _Gebruik detailweergave_: maak het mogelijk om door te klikken op een rij in de tabel en hier een detailweergave voor te tonen (optioneel)
- _Toon deze velden in de detailweergave_: beperk de detailweergave met vooringestelde velden. Dit is een lijst met velden, gesplitst door een enter

### (Oud) Templates

Met templates is het mogelijk om een tabelweergave of een veldweergave te tonen met gekoppelde data bij de detailweergave van een feature. Deze data komt uit een REST bron. Denk bijvoorbeeld aan het tonen van alle vestigingen uit het handelsregister bij een specifiek BAG-adres.

Per template zijn de volgende instellingen:

- _Bron_: de bron in Atlas
- _Endpoint_: het REST endpoint dat bevraagd wordt
- _Methode_: de REST methode die gebruikt wordt
- _Titel_: de naam van de tabel aan de voorkant
- _Tabel veld met lijst_: het veld in het HTTP response dat gebruikt wordt voor de lijstweergave
- _Tabel kopjes_: de kopjes van de tabel
- _Toon deze velden_: de velden van de tabel
- _Vrij veld template_: gebruik dit veld om géén tabelweergave maar een vrij template te tonen. Het is mogelijk om tekst op te maken met Markdown in dit veld. Dit is geen inline markdown veld. (optioneel)

Sla de gegevens op na het aanmaken van een gekoppelde laag.
