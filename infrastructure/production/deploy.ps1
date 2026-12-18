# Run explicitly from a trusted PowerShell session. This creates billable resources.
[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$ParametersFile,
  [Parameter(Mandatory)][ValidatePattern('^[a-zA-Z0-9._-]{1,100}$')][string]$Tag,
  [ValidatePattern('^[a-zA-Z][a-zA-Z0-9-]{0,80}$')][string]$Stack = 'andaaz-se',
  [switch]$Execute
)
$ErrorActionPreference = 'Stop'
$parameters = Get-Content -LiteralPath $ParametersFile -Raw | ConvertFrom-Json
$root = Resolve-Path "$PSScriptRoot/../.."
Push-Location $root
function Invoke-CheckedCommand {
  param([string]$Executable, [string[]]$Arguments)
  & $Executable @Arguments
  if ($LASTEXITCODE -ne 0) { throw "$Executable failed with exit code $LASTEXITCODE" }
}
try {
  $cloud = @('--region', 'ap-southeast-2', '--profile', 'andaaz-team', '--no-cli-pager')
  Invoke-CheckedCommand node @('infrastructure/production/build.mjs')
  $template = Get-Content "$PSScriptRoot/sydney.generated.json" -Raw | ConvertFrom-Json
  $overrides = @()
  foreach ($name in $template.Parameters.PSObject.Properties.Name) {
    if ($name -in @('ApiImage','WorkerImage')) { continue }
    $value = $parameters.$name
    if (!$value -and !$template.Parameters.$name.Default) { throw "Missing $name" }
    if ($value) { $overrides += "$name=$value" }
  }
  if ($parameters.MongoSecretArn -notmatch '^arn:aws:secretsmanager:ap-southeast-2:958772492248:secret:') {
    throw 'MongoSecretArn must refer to a Secrets Manager secret in Sydney'
  }
  if (!$Execute) { Write-Output 'Inputs checked. No resources created.'; return }
  $account = Invoke-CheckedCommand aws (@('sts','get-caller-identity','--query','Account','--output','text') + $cloud)
  if ($account -ne '958772492248') { throw 'Unexpected AWS account' }
  $images = "$Stack-images"
  Invoke-CheckedCommand aws (@('cloudformation','deploy','--stack-name',$images,'--template-file',
    "$PSScriptRoot/images.generated.json",'--no-fail-on-empty-changeset') + $cloud)
  $outputs = Invoke-CheckedCommand aws (@('cloudformation','describe-stacks','--stack-name',$images,
    '--query','Stacks[0].Outputs','--output','json') + $cloud) | ConvertFrom-Json
  $registry = '958772492248.dkr.ecr.ap-southeast-2.amazonaws.com'
  aws ecr get-login-password @cloud | docker login --username AWS --password-stdin $registry
  if ($LASTEXITCODE -ne 0) { throw 'ECR authentication failed' }
  foreach ($service in 'Api','Worker') {
    $uri = ($outputs | Where-Object OutputKey -eq $service).OutputValue
    if (!$uri.StartsWith("$registry/")) { throw 'Unexpected image destination' }
    $image = "$uri`:$Tag"
    $build = if ($service -eq 'Api') { @('-f','infrastructure/production/Dockerfile','.') } else { @('ai-worker') }
    Invoke-CheckedCommand docker (@('build','--platform','linux/amd64','-t',$image) + $build)
    Invoke-CheckedCommand docker @('push',$image)
    $overrides += "$($service)Image=$image"
  }
  Invoke-CheckedCommand aws (@('cloudformation','deploy','--stack-name',$Stack,'--template-file',
    "$PSScriptRoot/sydney.generated.json",'--capabilities','CAPABILITY_IAM','--parameter-overrides') + $overrides + $cloud)
} finally { Pop-Location }
