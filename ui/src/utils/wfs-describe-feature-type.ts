export type TWfsFilterPropertyType = "boolean" | "int" | "number" | "date" | "date-time" | "time" | "string";

export interface IWfsFeatureProperty {
  name: string;
  type: TWfsFilterPropertyType;
}

export enum EWfsGeometryType {
  Point = "point",
  Line = "line",
  Polygon = "polygon",
}

const gmlGeometryTypes = new Map([
  ["PointPropertyType", EWfsGeometryType.Point],
  ["MultiPointPropertyType", EWfsGeometryType.Point],
  ["LineStringPropertyType", EWfsGeometryType.Line],
  ["MultiLineStringPropertyType", EWfsGeometryType.Line],
  ["CurvePropertyType", EWfsGeometryType.Line],
  ["MultiCurvePropertyType", EWfsGeometryType.Line],
  ["PolygonPropertyType", EWfsGeometryType.Polygon],
  ["MultiPolygonPropertyType", EWfsGeometryType.Polygon],
  ["SurfacePropertyType", EWfsGeometryType.Polygon],
  ["MultiSurfacePropertyType", EWfsGeometryType.Polygon],
]);

/**
 * Finds the elements that describe the properties of the requested feature type.
 * @param layerName - The WFS type name, optionally namespace-prefixed.
 * @param xml - The DescribeFeatureType response.
 * @returns The property declarations, or an empty array if the type is absent.
 */
const getFeatureTypeElements = (layerName: string, xml: string): Element[] => {
  const schema = new DOMParser().parseFromString(xml, "application/xml");
  const typeName = layerName.split(":").pop();
  const layerElement = Array.from(schema.getElementsByTagNameNS("*", "element")).find(
    (element) => element.parentNode === schema.documentElement && element.getAttribute("name") === typeName,
  );
  const declaredType = layerElement?.getAttribute("type")?.split(":").pop();
  const complexType = Array.from(schema.getElementsByTagNameNS("*", "complexType")).find(
    (element) => element.getAttribute("name") === (declaredType || `${typeName}Type`),
  );

  return complexType ? Array.from(complexType.getElementsByTagNameNS("*", "element")) : [];
};

/**
 * Resolves whether a property type refers to the GML namespace, regardless of its prefix.
 * @param element - The schema property declaration.
 * @param type - Its XML Schema type name.
 * @returns Whether the property type is defined by GML.
 */
const isGmlType = (element: Element, type: string): boolean => {
  const prefix = type.includes(":") ? type.split(":")[0] : null;
  const namespace = element.lookupNamespaceURI(prefix);
  return namespace === "http://www.opengis.net/gml" || Boolean(namespace?.startsWith("http://www.opengis.net/gml/"));
};

/**
 * Converts an XML Schema property type to the filter type used by the table controls.
 * @param type - The XML Schema type from a DescribeFeatureType element.
 * @returns The matching table filter type.
 */
const getWfsFilterPropertyType = (type: string): TWfsFilterPropertyType => {
  const normalizedType = type.toLowerCase().replace(/^(xsd|xs):/, "");
  if (
    [
      "byte",
      "short",
      "int",
      "integer",
      "long",
      "unsignedbyte",
      "unsignedshort",
      "unsignedint",
      "unsignedlong",
      "nonpositiveinteger",
      "negativeinteger",
      "nonnegativeinteger",
      "positiveinteger",
    ].includes(normalizedType)
  )
    return "int";
  if (["decimal", "double", "float"].includes(normalizedType)) return "number";
  if (normalizedType === "boolean") return "boolean";
  if (normalizedType === "date") return "date";
  if (normalizedType === "datetime") return "date-time";
  if (normalizedType === "time") return "time";
  return "string";
};

/**
 * Parses a WFS DescribeFeatureType XML response for a specific feature type.
 * @param layerName - The WFS feature type name, optionally including its namespace prefix.
 * @param xml - The DescribeFeatureType XML response body.
 * @returns The non-geometry properties and their table filter types.
 */
export const parseWfsDescribeFeatureType = (layerName: string, xml: string): IWfsFeatureProperty[] => {
  return getFeatureTypeElements(layerName, xml).flatMap((element) => {
    const name = element.getAttribute("name");
    const type = element.getAttribute("type") || "string";
    return name && !isGmlType(element, type) ? [{ name, type: getWfsFilterPropertyType(type) }] : [];
  });
};

/**
 * Reads the geometry families declared in a WFS feature schema.
 * @param layerName - The WFS type name, optionally namespace-prefixed.
 * @param xml - The DescribeFeatureType response.
 * @returns The known geometry families, or an empty array when the schema does not constrain the geometry.
 */
export const parseWfsGeometryTypes = (layerName: string, xml: string): EWfsGeometryType[] => {
  const geometryTypes = new Set<EWfsGeometryType>();
  for (const element of getFeatureTypeElements(layerName, xml)) {
    const type = element.getAttribute("type") ?? "";
    if (!isGmlType(element, type)) continue;

    const localType = type.split(":").pop() ?? "";
    if (localType === "GeometryPropertyType" || localType === "MultiGeometryPropertyType") return [];

    const geometryType = gmlGeometryTypes.get(localType);
    if (geometryType) geometryTypes.add(geometryType);
  }
  return [...geometryTypes];
};
