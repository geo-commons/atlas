import { Resource, WebMapTileServiceImageryProvider } from "cesium";
import { afterEach, expect, it, vi } from "vitest";
import { ELayerTypes } from "@/types/layer";
import { createImageryProvider } from "@/components/MapRenderer/renderers/Cesium/imagery";
import { createLayer } from "../unit/factories/layer.factory";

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

const layer = createLayer({ source_type: ELayerTypes.WMTS, name: "Parcels", url: "https://example.com/wmts" });

afterEach(() => vi.restoreAllMocks());

it("uses WMTS capabilities to request the right matrix and tile in the browser", async () => {
  const fetchCapabilities = vi.spyOn(window, "fetch").mockResolvedValue(new Response(capabilities));
  const fetchImage = vi.spyOn(Resource.prototype, "fetchImage").mockReturnValue(undefined);
  const { signal } = new AbortController();
  const provider = await createImageryProvider(layer, signal);

  expect(fetchCapabilities).toHaveBeenCalledWith(
    new URL("https://example.com/wmts?service=WMTS&request=GetCapabilities"),
    { signal },
  );
  expect(provider).toBeInstanceOf(WebMapTileServiceImageryProvider);
  provider?.requestImage(0, 0, 0);

  const [tileResource] = fetchImage.mock.contexts as Resource[];
  expect(tileResource.url).toBe("https://example.com/tiles/default/WebMercator/WebMercator%3A0/0/0.png");
});

it("skips a WMTS grid that does not match Cesium's tile grid", async () => {
  const shiftedGrid = capabilities.replace("-20037508.342789244", "-20030000");
  vi.spyOn(window, "fetch").mockResolvedValue(new Response(shiftedGrid));

  await expect(createImageryProvider(layer, new AbortController().signal)).resolves.toBeUndefined();
});

it("reports a failed WMTS request", async () => {
  vi.spyOn(window, "fetch").mockResolvedValue(new Response(null, { status: 503 }));

  await expect(createImageryProvider(layer, new AbortController().signal)).rejects.toThrow(
    "Could not load WMTS capabilities (503)",
  );
});
