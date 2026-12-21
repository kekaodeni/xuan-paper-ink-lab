#version 300 es
layout(location=0) in vec4 positionDose;
layout(location=1) in vec2 contact;
layout(location=2) in vec2 span;
out vec4 transfer;
void main(){
 // Integrate the finite contact along the bent hair. The seven
 // longitudinal loads sum to one and share the same swept boundaries.
 float z=float(gl_InstanceID)-3.;
 float weight=(16.-z*z)/84.;
 gl_Position=vec4((positionDose.xy+span*(z/3.))/512.-1.,0.,1.);
 transfer=vec4(positionDose.zw*weight,contact.x*weight,contact.y);
}
