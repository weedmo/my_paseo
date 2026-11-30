# HTML Artifact

Paseo 파일 탭에서 원격 워크스페이스의 단일 HTML을 엽니다. 채팅에서 에이전트에게 HTML을 만들고 publish_artifact로 연결해 달라고 요청하세요. 답변의 파일 링크나 파일 탐색기에서 HTML을 열고 **Open with… → HTML Artifact**를 선택하세요.

웹·데스크톱에서는 격리된 프레임에서 스크립트와 내장 영상을 실행합니다. CDN 스크립트에는 클라이언트의 네트워크 접근이 필요합니다. 오프라인 보고서는 스크립트와 미디어를 HTML에 포함하세요. 모바일 네이티브 앱은 Paseo의 정적 DocumentFrame을 사용합니다. 링크는 워크스페이스 파일을 가리키므로 파일을 옮기면 다시 연결해야 합니다.

다른 호스트에는 이 디렉터리를 복사하고 npm ci 후 해당 호스트에서 paseo plugin install "$PWD"를 실행하세요.
