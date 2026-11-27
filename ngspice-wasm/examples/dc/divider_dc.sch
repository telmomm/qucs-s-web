<Qucs Schematic 26.1.1>
<Properties>
  <View=0,0,800,600,1,0,0>
  <Grid=10,10,1>
  <DataSet=divider_dc.dat>
  <DataDisplay=divider_dc.dpl>
  <OpenDisplay=0>
  <Script=divider_dc.m>
  <RunScript=0>
  <showFrame=0>
</Properties>
<Symbol>
</Symbol>
<Components>
  <Vdc V1 1 30 130 18 -26 0 1 "10 V" 1>
  <GND * 1 30 180 0 0 0 0>
  <R R1 1 100 80 -26 15 0 0 "1k" 1 "26.85" 0 "0.0" 0 "0.0" 0 "26.85" 0 "european" 0>
  <R R2 1 200 130 15 -26 0 1 "3k" 1 "26.85" 0 "0.0" 0 "0.0" 0 "26.85" 0 "european" 0>
  <GND * 1 200 180 0 0 0 0>
  <.DC DC1 1 -50 300 0 33 0 0 "26.85" 0 "0.001" 0 "1 pA" 0 "1 uV" 0 "no" 0 "150" 0 "no" 0 "none" 0 "CroutLU" 0>
</Components>
<Wires>
  <30 160 30 180 "" 0 0 0 "">
  <30 80 30 100 "" 0 0 0 "">
  <30 80 70 80 "in" 40 50 0 "">
  <130 80 200 80 "out" 170 50 30 "">
  <200 80 200 100 "" 0 0 0 "">
  <200 160 200 180 "" 0 0 0 "">
</Wires>
<Diagrams>
</Diagrams>
<Paintings>
  <Text 300 60 12 #000000 0 "Resistive divider: V1 = 10 V, R1 = 1 kOhm, R2 = 3 kOhm:\nv(out) = 7.5 V, I = 2.5 mA">
</Paintings>
