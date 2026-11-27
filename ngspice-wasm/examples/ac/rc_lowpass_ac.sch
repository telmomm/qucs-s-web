<Qucs Schematic 26.1.1>
<Properties>
  <View=0,0,800,600,1,0,0>
  <Grid=10,10,1>
  <DataSet=rc_lowpass_ac.dat>
  <DataDisplay=rc_lowpass_ac.dpl>
  <OpenDisplay=0>
  <Script=rc_lowpass_ac.m>
  <RunScript=0>
  <showFrame=0>
</Properties>
<Symbol>
</Symbol>
<Components>
  <Vac V1 1 30 130 -78 -26 1 1 "1 V" 1 "1 kHz" 0 "0" 0 "0" 0>
  <GND * 1 30 180 0 0 0 0>
  <R R1 1 100 80 -26 15 0 0 "1k" 1 "26.85" 0 "0.0" 0 "0.0" 0 "26.85" 0 "european" 0>
  <C C1 1 200 130 17 -26 0 1 "100n" 1 "" 0 "neutral" 0>
  <GND * 1 200 180 0 0 0 0>
  <.AC AC1 1 -50 300 0 45 0 0 "log" 1 "10 Hz" 1 "100 kHz" 1 "401" 1 "no" 0>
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
  <Text 300 60 12 #000000 0 "RC low-pass, R = 1 kOhm, C = 100 nF:\nf(-3 dB) = 1/(2 pi R C) = 1591.55 Hz">
</Paintings>
