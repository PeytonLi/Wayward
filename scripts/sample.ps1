Add-Type -AssemblyName System.Speech
$s=New-Object System.Speech.Synthesis.SpeechSynthesizer
foreach ($line in @('At reception go east.', 'Take the stairs to level two.', 'Continue to the junction.', 'Follow signs for Oncology.')) {
$i++
$s.SetOutputToWaveFile((Join-Path (Get-Location) "public/sample$i.wav"))
$s.Speak($line)
$s.SetOutputToNull()
}
$s.Dispose()
