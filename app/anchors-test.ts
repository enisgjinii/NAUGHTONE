export const getOuterCorner = (edge: any) => {
  return edge.start.z > edge.end.z ? edge.start : edge.end;
}
