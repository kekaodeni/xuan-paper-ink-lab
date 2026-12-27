#version 300 es
layout(location=0) in vec4 positionDose;
layout(location=1) in vec2 contact;
layout(location=2) in vec2 span;
out vec4 transfer;
// Integrate each swept bundle over the area of a pore as well as along
// its bent length. Each axis partitions the cell in proportion to the
// 7 longitudinal weights. The samples are at the midpoints of those
// intervals, permuted to minimise x/y and length correlations. Their
// weighted centroid is exactly zero. No extra passes, no screen filter.
const vec2 cell[7]=vec2[7](vec2(47.,21.),vec2(-48.,-58.),vec2(-21.,-1.),
 vec2(24.,68.),vec2(69.,-31.),vec2(-72.,40.),vec2(1.,-77.));
void main(){
 // Integrate the finite contact along the bent hair. The seven
 // longitudinal loads sum to one and share the same swept boundaries.
 float z=float(gl_InstanceID)-3.;
 float weight=(16.-z*z)/84.;
 gl_Position=vec4((positionDose.xy+span*(z/3.)+cell[gl_InstanceID]/168.)/(.5*SHEET)-1.,0.,1.);
 transfer=vec4(positionDose.zw*weight,contact.x*weight,contact.y);
}
