import { Resource, WebMapTileServiceImageryProvider } from "cesium";
import { afterEach, expect, it, vi } from "vitest";
import { optionsFromCapabilities } from "ol/source/WMTS";
import { createWmtsImageryProvider } from "@/components/MapRenderer/renderers/Cesium/imagery";
import { fetchWmtsCapabilities } from "@/services/wmts";

const capabilities = `
  <Capabilities xmlns="http://www.opengis.net/wmts/1.0" xmlns:ows="http://www.opengis.net/ows/1.1">
    <Contents>
      <Layer>
        <ows:Identifier>Parcels</ows:Identifier>
        <Style isDefault="true"><ows:Identifier>default</ows:Identifier></Style>
        <Format>image/png</Format>
        <TileMatrixSetLink><TileMatrixSet>WebMercator</TileMatrixSet></TileMatrixSetLink>
        <ResourceURL format="image/png" resourceType="tile"
          template="https://example.com/tiles/{Style}/{TileMatrixSet}/{TileMatrix}/{TileRow}/{TileCol}.png"/>
      </Layer>
      <TileMatrixSet>
        <ows:Identifier>WebMercator</ows:Identifier>
        <ows:SupportedCRS>urn:ogc:def:crs:EPSG::3857</ows:SupportedCRS>
        <TileMatrix>
          <ows:Identifier>WebMercator:0</ows:Identifier>
          <ScaleDenominator>559082264.0287178</ScaleDenominator>
          <TopLeftCorner>-20037508.342789244 20037508.342789244</TopLeftCorner>
          <TileWidth>256</TileWidth><TileHeight>256</TileHeight>
          <MatrixWidth>1</MatrixWidth><MatrixHeight>1</MatrixHeight>
        </TileMatrix>
      </TileMatrixSet>
    </Contents>
  </Capabilities>`;

const readOptions = async (xml: string) => {
  vi.spyOn(window, "fetch").mockResolvedValueOnce(new Response(xml));
  const service = await fetchWmtsCapabilities("https://example.com/wmts");
  return optionsFromCapabilities(service, { layer: "Parcels", projection: "EPSG:3857" })!;
};

afterEach(() => vi.restoreAllMocks());

it("uses WMTS capabilities to request the right matrix and tile in the browser", async () => {
  const fetchImage = vi.spyOn(Resource.prototype, "fetchImage").mockReturnValue(undefined);
  const provider = await createWmtsImageryProvider(await readOptions(capabilities));

  expect(provider).toBeInstanceOf(WebMapTileServiceImageryProvider);
  provider?.requestImage(0, 0, 0);

  const [tileResource] = fetchImage.mock.contexts as Resource[];
  expect(tileResource.url).toBe("https://example.com/tiles/default/WebMercator/WebMercator%3A0/0/0.png");
});

it("skips a WMTS grid that does not match Cesium's tile grid", async () => {
  const shiftedGrid = capabilities.replace("-20037508.342789244", "-20030000");
  await expect(createWmtsImageryProvider(await readOptions(shiftedGrid))).resolves.toBeUndefined();
});
