Binnen Bronnen worden de zogenaamde endpoints geconfigureerd. Een endpoint biedt toegang tot de gegevens die bijvoorbeeld op [Geoserver](https://geoserver.org/){target="\_blank"} opgeslagen zijn.
Om bijvoorbeeld WMS (Web Map Service) gegevens van Geoserver op te halen kan dit het endpoint zijn:

```
http://mijnserver.nl/geoserver/wms
```

Binnen Atlas kunnen meerdere endpoints geconfigureerd worden. Zo kan er een bron voor WMS lagen zijn, voor WFS (Web Feature Service) of bronnen voor externe kaartlagen. Bronnen kunnen toegevoegd, bewerkt of verwijderd worden.

Klik op Nieuwe bron om een bron toe te voegen. Vul de Titel in, deze verschijnt in het hoofdmenu bronnen. Het veld Kort kenmerk moet een unieke waarde hebben en mag geen spaties bevatten. Vul bij de URL het endpoint in.

### Algemene gegevens

- **Titel**
  Dit is de titel zoals ingegeven bij het aanmaken van de bron.

- **URL**
  Dit is de URL zoals ingegeven bij het aanmaken van de bron.

- **Type bron**
  Kies **OWS**, **WMTS**, **REST** of **3D Tiles**. Vul voor **3D Tiles** de URL van de bron in. Het pad naar de tileset vul je in bij **Laagnaam** op de kaartlaag. Zie [3D Tiles configureren](kaartlagen.md#3d-tiles-configureren) voor het voorbeeld met 3DBAG.

### Toegang

- **Vereis inlog voor deze bron**  
  Wanneer deze optie is aangevinkt kan de kaartlaag die deze bron gebruikt, alleen bekeken worden door ingelogde gebruikers.  
  Gebruik dit ook voor ['per layer security'](layer_security.md){target="\_blank"}.
- **Verstuur authenticatie-informatie naar bron**
  Schakel dit alleen in voor vertrouwde bronnen die een inlogtoken nodig hebben. Deze instelling staat standaard uit en wordt niet gebruikt voor verzoeken voor 3D Tiles. Zie [beveiliging](layer_security.md) voor de toegangsinstellingen van Atlas.
- **Groepen**
  Wanneer er [gebruikersgroepen](groepen.md){target="\_blank"} zijn aangemaakt, kunnen hier deze gebruikersgroepen geselecteerd worden. De kaartlagen die deze bron gebruiken, kunnen dan alleen bekeken worden door de geselecteerde gebruikergroepen. Zie ook het onderdeel [beveiliging](layer_security.md){target="\_blank"}.
