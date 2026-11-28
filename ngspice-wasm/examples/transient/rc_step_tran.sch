<Qucs Schematic 26.1.1>
<Properties>
  <View=0,0,800,600,1,0,0>
  <Grid=10,10,1>
  <DataSet=rc_step_tran.dat>
  <DataDisplay=rc_step_tran.dpl>
  <OpenDisplay=0>
  <Script=rc_step_tran.m>
  <RunScript=0>
  <showFrame=0>
</Properties>
<Symbol>
</Symbol>
<Components>
  <Vpulse V1 1 30 130 18 -26 0 1 "0 V" 1 "1 V" 1 "0" 1 "100 ms" 1 "1 ns" 0 "1 ns" 0>
  <GND * 1 30 180 0 0 0 0>
  <R R1 1 100 80 -26 15 0 0 "1k" 1 "26.85" 0 "0.0" 0 "0.0" 0 "26.85" 0 "european" 0>
  <C C1 1 200 130 17 -26 0 1 "1u" 1 "" 0 "neutral" 0>
  <GND * 1 200 180 0 0 0 0>
  <.TR TR1 1 -50 300 0 75 0 0 "lin" 1 "0" 1 "5 ms" 1 "501" 0 "Trapezoidal" 0 "2" 0 "1 ns" 0 "1e-16" 0 "150" 0 "0.001" 0 "1 pA" 0 "1 uV" 0 "26.85" 0 "1e-3" 0 "1e-6" 0 "1" 0 "CroutLU" 0 "no" 0 "yes" 0 "0" 0>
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
  <Text 300 60 12 #000000 0 "RC step response, R = 1 kOhm, C = 1 uF:\ntau = RC = 1 ms, v(out, t = tau) = 63.2 %">
</Paintings>
