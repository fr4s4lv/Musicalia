Pod::Spec.new do |s|
  s.name             = 'cartella_condivisa'
  s.version          = '1.0.0'
  s.summary          = 'Cartella condivisa scelta in File, con accesso permanente.'
  s.homepage         = 'https://github.com/fr4s4lv/Musicalia-'
  s.license          = { :type => 'MIT' }
  s.author           = { 'Musicalia' => 'frasalv@msn.com' }
  s.source           = { :path => '.' }
  s.source_files     = 'Classes/**/*'
  s.dependency 'Flutter'
  s.platform         = :ios, '13.0'
  s.swift_version    = '5.0'
end
