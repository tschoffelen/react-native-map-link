// eslint-disable-next-line @typescript-eslint/no-var-requires
const {withAndroidManifest, withInfoPlist} = require('@expo/config-plugins');

/**
 * iOS URL scheme for each app, or '' if there is nothing to declare.
 * @type {Record<string, string>}
 */
const appSchemes = {
  'apple-maps': '',
  'google-maps': 'comgooglemaps',
  citymapper: 'citymapper',
  uber: 'uber',
  lyft: 'lyft',
  transit: 'transit',
  truckmap: 'truckmap',
  waze: 'waze',
  tomtomgo: 'tomtomgo',
  outmap: 'outmap',
  yandex: 'yandexnavi',
  moovit: 'moovit',
  'yandex-taxi': 'yandextaxi',
  'yandex-maps': 'yandexmaps',
  kakaomap: 'kakaomap',
  tmap: 'tmap',
  mapycz: 'szn-mapy',
  'maps-me': 'mapsme',
  osmand: 'osmandmaps',
  gett: 'gett',
  navermap: 'nmap',
  dgis: 'dgis',
  liftago: 'lftgpas',
  petalmaps: 'petalmaps',
  sygic: 'com.sygic.aura',
  here: 'here-route',
  dashtagmaps: 'dashtagmaps',
  mapquest: 'quest',
  truckroute: 'truckroute',
  truckerPath: 'truckerpath',
  neshan: '', // Android only
};

// Declared when `apps` is not set. This is the list from before that option was
// added, so Sygic and Trucker Path still differ from the above (see #369).
const defaultSchemes = Object.keys(appSchemes)
  .filter((app) => app !== 'truckerPath')
  .map((app) => (app === 'sygic' ? 'sygic' : appSchemes[app]))
  .filter(Boolean);

/**
 * @param {string[]} [apps]
 */
const getSchemes = (apps) => {
  if (!apps) {
    return defaultSchemes;
  }
  const supported = Object.keys(appSchemes);
  const unsupported = apps.filter((app) => !supported.includes(app));
  if (unsupported.length) {
    throw new Error(
      `react-native-map-link: apps [${unsupported}] are not supported apps, please provide some of the supported apps [${supported}]`,
    );
  }
  return apps.map((app) => appSchemes[app]).filter(Boolean);
};

const intents = ['geo', 'waze'].map((app) => {
  return {
    action: [{$: {'android:name': 'android.intent.action.VIEW'}}],
    data: [{$: {'android:scheme': app}}],
  };
});

/**
 * @type {import('@expo/config-plugins').ConfigPlugin<{apps?: string[]} | void>}
 */
module.exports = function withReactNativeMapLink(config, props) {
  const schemes = getSchemes(props?.apps);

  config = withAndroidManifest(config, async (modConfig) => {
    const queries = (modConfig.modResults.manifest.queries ??= []);
    const query = (queries[0] ??= {package: []});
    const packageName = 'org.rajman.neshan.traffic.tehran.navigator';
    if (
      !queries.some((item) =>
        item.package?.some(
          (entry) => entry.$?.['android:name'] === packageName,
        ),
      )
    ) {
      (query.package ??= []).push({$: {'android:name': packageName}});
    }

    let intent = query.intent ?? [];
    intents.forEach((newIntent) => {
      const newScheme = newIntent.data[0].$['android:scheme'];
      const existing = intent.some((intentItem) => {
        const data = Array.isArray(intentItem.data)
          ? intentItem.data
          : [intentItem.data];
        const existingScheme = data[0]?.$?.['android:scheme'];
        return existingScheme === newScheme;
      });
      if (!existing) {
        intent.push(newIntent);
      }
    });

    query.intent = intent;
    return modConfig;
  });

  config = withInfoPlist(config, (modConfig) => {
    const existing = modConfig.modResults.LSApplicationQueriesSchemes ?? [];
    schemes.forEach((scheme) => {
      if (!existing.includes(scheme)) {
        existing.push(scheme);
      }
    });

    modConfig.modResults.LSApplicationQueriesSchemes = existing;
    return modConfig;
  });

  return config;
};
