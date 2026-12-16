Pod::Spec.new do |s|
  s.name             = 'midi_ingresso'
  s.version          = '1.0.0'
  s.summary          = 'Note da una tastiera MIDI (CoreMIDI).'
  s.homepage         = 'https://github.com/fr4s4lv/Musicalia'
  s.license          = { :type => 'MIT' }
  s.author           = { 'Musicalia' => 'frasalv@msn.com' }
  s.source           = { :path => '.' }
  s.source_files     = 'Classes/**/*'
  s.dependency 'Flutter'
  s.frameworks       = 'CoreMIDI'
  s.platform         = :ios, '13.0'
  s.swift_version    = '5.0'
end
