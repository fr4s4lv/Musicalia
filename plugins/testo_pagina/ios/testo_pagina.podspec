Pod::Spec.new do |s|
  s.name             = 'testo_pagina'
  s.version          = '1.0.0'
  s.summary          = 'Lettura dei testi di un\'immagine con Vision.'
  s.homepage         = 'https://github.com/fr4s4lv/Musicalia-'
  s.license          = { :type => 'MIT' }
  s.author           = { 'Musicalia' => 'frasalv@msn.com' }
  s.source           = { :path => '.' }
  s.source_files     = 'Classes/**/*'
  s.dependency 'Flutter'
  s.frameworks       = 'Vision'
  s.platform         = :ios, '13.0'
  s.swift_version    = '5.0'
end
