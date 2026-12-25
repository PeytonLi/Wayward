Add-Type -AssemblyName System.Speech
$s=New-Object System.Speech.Synthesis.SpeechSynthesizer
$s.SelectVoiceByHints([System.Speech.Synthesis.VoiceGender]::Female)
$s.Rate=-1
$s.SetOutputToWaveFile((Join-Path (Get-Location) 'public/visitor.wav'))
$s.Speak('My letter says Oncology. The sign says Cancer Centre. Am I in the right place?')
$s.Dispose()
