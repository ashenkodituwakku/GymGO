/** Phones draw glass natively (see Glass.tsx); nothing to set up here. */

export function installLiquidGlass(): void {}

export function sizeRefraction(_width: number, _height: number, _radius?: number): void {}

/** Marks a view for the web's glass styles; nothing on phones. */
export function glassMark(_kind: 'bar' | 'shine' | 'lens' | 'lift' | 'panel-shine' | 'pill' | 'wash' | 'sheet' | 'hold'): object {
  return {};
}

/** The sidebar's glass pane, for the web; phones draw their own glass. */
export function panelRefraction(_width: number, _height: number, _radius?: number): object {
  return {};
}

/** A sheet's glass over the map, for the web; phones draw their own glass. */
export function sheetRefraction(_width: number, _height: number, _radius: number): object {
  return {};
}

/** A refraction sized to one glass control, for the web; phones draw their own glass. */
export function refractionFor(_width: number, _height: number, _radius?: number): object {
  return {};
}

/** The web's glass follows your Liquid Glass level through CSS; phones read it from the theme. */
export function setGlassLevel(_level: number): void {}

/** A browser sheet's blur at a level (liquidGlass.web.ts); phones blur their own. */
export function sheetBlur(_level: number): number {
  return 11;
}

/** The browser glass's frost at a level (liquidGlass.web.ts); phones scale their own glass. */
export function glassK(_level: number): number {
  return 1;
}
