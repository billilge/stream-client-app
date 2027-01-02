Pod::Spec.new do |s|
  s.name           = 'WebViewCookies'
  s.version        = '0.1.0'
  s.summary        = '웹뷰 쿠키 읽기·지우기'
  s.author         = ''
  s.homepage       = 'https://github.com/billilge/stream-client-app'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
