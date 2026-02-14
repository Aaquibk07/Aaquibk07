import { createConfig } from '@gluestack-ui/themed';

export const config = createConfig({
  aliases: {
    p: 'padding',
    px: 'paddingHorizontal',
    py: 'paddingVertical',
    pt: 'paddingTop',
    pb: 'paddingBottom',
    m: 'margin',
    mx: 'marginHorizontal',
    my: 'marginVertical',
    mt: 'marginTop',
    mb: 'marginBottom',
    bg: 'backgroundColor',
    w: 'width',
    h: 'height',
  },
  tokens: {
    colors: {},
    space: {},
    borderWidths: {},
    radii: {},
    breakpoints: {},
    mediaQueries: {},
    letterSpacings: {},
    lineHeights: {},
    fontWeights: {},
    fonts: {},
    fontSizes: {},
  },
});

export type Config = typeof config;
