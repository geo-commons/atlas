export interface IAdminNavigationItem {
  label: string;
  path: string;
  icon: string;
  external?: boolean;
}

export interface IAdminNavigationGroup {
  label: string;
  items: IAdminNavigationItem[];
}

export const adminNavigationGroups: IAdminNavigationGroup[] = [
  {
    label: "Algemeen",
    items: [
      { label: "Atlas configuratie", path: "/configuration", icon: "pi-cog" },
      { label: "Portaal configuratie", path: "/portal-configuration", icon: "pi-home" },
      { label: "Algemene gegevens", path: "/general-information", icon: "pi-info-circle" },
      { label: "Admin documentatie", path: "/atlas/admin/docs/", icon: "pi-book", external: true },
    ],
  },
  {
    label: "Kaarten en data",
    items: [
      { label: "Kaarten", path: "/maps", icon: "pi-map" },
      { label: "Kaartlagen", path: "/layers", icon: "pi-clone" },
      { label: "Bronnen", path: "/sources", icon: "pi-database" },
      { label: "Categorieën", path: "/categories", icon: "pi-folder" },
      { label: "Metadatasets", path: "/metadatasets", icon: "pi-tags" },
      { label: "Viewers", path: "/viewers", icon: "pi-desktop" },
      { label: "Tabellen", path: "/tables", icon: "pi-table" },
      { label: "Tabellen (old)", path: "/tables_old", icon: "pi-table" },
    ],
  },
  {
    label: "Toegang en activiteit",
    items: [
      { label: "Gebruikers", path: "/users", icon: "pi-user" },
      { label: "Groepen", path: "/groups", icon: "pi-users" },
      { label: "Autorisaties", path: "/authorizations", icon: "pi-shield" },
      { label: "Verzoeklogs", path: "/logs", icon: "pi-list" },
      { label: "Wijzigingsgeschiedenis", path: "/audit-logs", icon: "pi-history" },
    ],
  },
];
