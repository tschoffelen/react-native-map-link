import type {
  AndroidManifest,
  ExportedConfig,
  InfoPlist,
} from '@expo/config-plugins';
import withMapLink from '../app.plugin';
import {generatePrefixes} from '../src/constants';

const applyManifest = async (
  manifest: Partial<AndroidManifest['manifest']>,
) => {
  const config = withMapLink({name: 'test', slug: 'test'}) as ExportedConfig;
  const mod = config.mods?.android?.manifest;
  if (!mod) {
    throw new Error('Android manifest mod was not registered');
  }
  const result = await mod({
    ...config,
    modRawConfig: config,
    modRequest: {
      projectRoot: __dirname,
      platformProjectRoot: __dirname,
      platform: 'android',
      modName: 'manifest',
      introspect: true,
    },
    // Intentionally incomplete to exercise initialization of missing queries.
    modResults: {manifest: manifest as AndroidManifest['manifest']},
  });
  return result.modResults.manifest;
};

const applyInfoPlist = async (
  props?: {apps?: string[]},
  infoPlist: InfoPlist = {},
) => {
  const config = withMapLink(
    {name: 'test', slug: 'test'},
    props,
  ) as ExportedConfig;
  const mod = config.mods?.ios?.infoPlist;
  if (!mod) {
    throw new Error('iOS plist mod was not registered');
  }
  const result = await mod({
    ...config,
    modRawConfig: config,
    modRequest: {
      projectRoot: __dirname,
      platformProjectRoot: __dirname,
      platform: 'ios',
      modName: 'infoPlist',
      introspect: true,
    },
    modResults: infoPlist,
  });
  return result.modResults.LSApplicationQueriesSchemes;
};

describe('Android Neshan package visibility', () => {
  const packageName = 'org.rajman.neshan.traffic.tehran.navigator';

  it('initializes queries and preserves existing map intents', async () => {
    const manifest = await applyManifest({});
    expect(manifest.queries[0].package).toEqual([
      {$: {'android:name': packageName}},
    ]);
    expect(
      manifest.queries[0].intent?.map((intent) => intent.data?.[0].$),
    ).toEqual([{'android:scheme': 'geo'}, {'android:scheme': 'waze'}]);
  });

  it('preserves other queries and does not duplicate the package on rerun', async () => {
    const existingPackage = {$: {'android:name': 'com.example.other'}};
    const manifest = await applyManifest({
      queries: [{package: [existingPackage]}],
    });
    const repeated = await applyManifest(manifest);
    expect(repeated.queries[0].package).toEqual([
      existingPackage,
      {$: {'android:name': packageName}},
    ]);
    expect(repeated.queries[0].intent).toHaveLength(2);
  });

  it('recognizes a package declaration in another queries element', async () => {
    const manifest = await applyManifest({
      queries: [{package: []}, {package: [{$: {'android:name': packageName}}]}],
    });
    expect(manifest.queries[0].package).toEqual([]);
  });

  it('does not add an unverified iOS Neshan scheme', async () => {
    const config = withMapLink({name: 'test', slug: 'test'}) as ExportedConfig;
    const mod = config.mods?.ios?.infoPlist;
    if (!mod) {
      throw new Error('iOS plist mod was not registered');
    }
    const result = await mod({
      ...config,
      modRawConfig: config,
      modRequest: {
        projectRoot: __dirname,
        platformProjectRoot: __dirname,
        platform: 'ios',
        modName: 'infoPlist',
        introspect: true,
      },
      modResults: {},
    });
    expect(result.modResults.LSApplicationQueriesSchemes).not.toContain('nshn');
    expect(result.modResults.LSApplicationQueriesSchemes).not.toContain(
      'neshan',
    );
  });
});

describe('iOS query schemes', () => {
  it('declares the same schemes as before without the apps option', async () => {
    const schemes = [
      'comgooglemaps',
      'citymapper',
      'uber',
      'lyft',
      'transit',
      'truckmap',
      'waze',
      'tomtomgo',
      'outmap',
      'yandexnavi',
      'moovit',
      'yandextaxi',
      'yandexmaps',
      'kakaomap',
      'tmap',
      'szn-mapy',
      'mapsme',
      'osmandmaps',
      'gett',
      'nmap',
      'dgis',
      'lftgpas',
      'petalmaps',
      'sygic',
      'here-route',
      'dashtagmaps',
      'quest',
      'truckroute',
    ];
    expect(await applyInfoPlist()).toEqual(schemes);
    expect(await applyInfoPlist({})).toEqual(schemes);
  });

  it('only declares the schemes of the given apps', async () => {
    expect(
      await applyInfoPlist({
        apps: ['google-maps', 'waze', 'apple-maps', 'neshan'],
      }),
    ).toEqual(['comgooglemaps', 'waze']);
    expect(await applyInfoPlist({apps: []})).toEqual([]);
  });

  it('keeps existing schemes and does not add duplicates on rerun', async () => {
    const props = {apps: ['google-maps', 'waze']};
    const schemes = await applyInfoPlist(props, {
      LSApplicationQueriesSchemes: ['mailto', 'waze'],
    });
    expect(schemes).toEqual(['mailto', 'waze', 'comgooglemaps']);
    expect(
      await applyInfoPlist(props, {LSApplicationQueriesSchemes: schemes}),
    ).toEqual(['mailto', 'waze', 'comgooglemaps']);
  });

  it('declares the scheme that is used to detect each app', async () => {
    const prefixes = generatePrefixes({naverCallerName: 'test'});
    for (const [app, prefix] of Object.entries(prefixes)) {
      const undeclared = app === 'apple-maps' || app === 'neshan';
      expect(await applyInfoPlist({apps: [app]})).toEqual(
        undeclared ? [] : [prefix.split('://')[0]],
      );
    }
  });

  it('throws on apps that are not supported', () => {
    expect(() =>
      withMapLink({name: 'test', slug: 'test'}, {apps: ['google']}),
    ).toThrow('apps [google] are not supported');
  });
});
