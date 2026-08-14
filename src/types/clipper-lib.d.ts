/**
 * Minimal typings for the parts of clipper-lib (Clipper 6.4, JS port) that the
 * zone-splitting geometry uses. The library ships untyped.
 */
declare module 'clipper-lib' {
  namespace ClipperLib {
    interface IntPoint {
      X: number;
      Y: number;
    }
    type Path = IntPoint[];
    type Paths = Path[];

    class Clipper {
      AddPaths(paths: Paths, polyType: number, closed: boolean): boolean;
      Execute(
        clipType: number,
        solution: Paths,
        subjFillType: number,
        clipFillType: number,
      ): boolean;
      static Area(path: Path): number;
      static CleanPolygons(paths: Paths, distance: number): Paths;
    }

    const PolyType: { ptSubject: number; ptClip: number };
    const ClipType: {
      ctIntersection: number;
      ctUnion: number;
      ctDifference: number;
      ctXor: number;
    };
    const PolyFillType: { pftEvenOdd: number; pftNonZero: number };
  }

  export = ClipperLib;
}
