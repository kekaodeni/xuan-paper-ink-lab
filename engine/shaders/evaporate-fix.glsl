// Inserted after D2Q9 streaming. Scale all populations equally on evaporation.
float source=texelFetch(film,x,0).z;
float surfaceWater=texelFetch(film,x,0).y;
// A sized sheet retains liquid near the exposed surface rather than deep pores.
float removal=min(r,evap*(.000195+.00072*b.w*b.w+.00084*smoothstep(.012,.32,r)+.00066*edgeBoost*exposed)
                       *(1.-.86*raw*smoothstep(.0,.048,surfaceWater))
                       *(1.-.68*smoothstep(.0,.056,surfaceWater)));
float retained=r>0.?(r-removal)/r:0.;
momentum*=retained;
for(int k=0;k<8;k++)f[k]=f[k]*retained+source*(k<4?1./9.:1./36.);
r=r-removal+source;
force+=edgeBoost*evap*replenish*.36;
