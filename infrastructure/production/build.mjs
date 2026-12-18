import { readFileSync, writeFileSync } from 'node:fs'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/^\uFEFF/, '')
const ref = Ref => ({ Ref })
const attr = (id, name = 'Arn') => ({ 'Fn::GetAtt': [id, name] })
const join = (...parts) => ({ 'Fn::Join': ['', parts] })
const resource = (Type, Properties) => ({ Type, Properties })
const string = { Type: 'String' }
const output = Value => ({ Value })
const policy = Statement => ({ Version: '2012-10-17', Statement })
const role = (Service, extra = {}) => resource('AWS::IAM::Role', {
  AssumeRolePolicyDocument: policy([{ Effect: 'Allow', Principal: { Service }, Action: 'sts:AssumeRole' }]), ...extra,
})
const lambdaRole = () => role('lambda.amazonaws.com', {
  ManagedPolicyArns: ['arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole'],
})
const lambda = (path, Variables) => resource('AWS::Lambda::Function', {
  Runtime: 'nodejs22.x', Handler: 'index.handler', Role: attr('LambdaRole'), Timeout: 12,
  Code: { ZipFile: read(path).replace("const { guide, reply } = require('../frontend/src/services/voice.js')",
    () => read('../../frontend/src/services/voice.js').replaceAll('export function ', 'function ')) }, Environment: { Variables },
})
function write(file, template) {
  writeFileSync(new URL(file + '.generated.json', import.meta.url), JSON.stringify(template, null, 2))
}

const repository = () => ({ ...resource('AWS::ECR::Repository', {
  ImageScanningConfiguration: { ScanOnPush: true }, ImageTagMutability: 'IMMUTABLE',
  EncryptionConfiguration: { EncryptionType: 'AES256' },
}), DeletionPolicy: 'Retain', UpdateReplacePolicy: 'Retain' })
write('images', { Resources: { Api: repository(), Worker: repository() },
  Outputs: { Api: output(attr('Api', 'RepositoryUri')), Worker: output(attr('Worker', 'RepositoryUri')) } })

// The Alexa endpoint can be provisioned separately from the Sydney application.
write('voice', {
  Parameters: { SkillId: { ...string, AllowedPattern: 'amzn1.ask.skill.[a-z0-9-]+' },
    ApiOrigin: { ...string, AllowedPattern: 'https://[a-z0-9.-]+' } },
  Resources: {
    LambdaRole: lambdaRole(),
    Voice: lambda('../../alexa/index.cjs', { SKILL_ID: ref('SkillId'), API_ORIGIN: ref('ApiOrigin') }),
    Invoke: resource('AWS::Lambda::Permission', { Action: 'lambda:InvokeFunction', FunctionName: ref('Voice'),
      Principal: 'alexa-appkit.amazon.com', EventSourceToken: ref('SkillId') }),
  },
  Outputs: { Endpoint: output(attr('Voice')) },
})
const optionalArtSecret = value => ({'Fn::If':['HasStoryKey',value,ref('AWS::NoValue')]})
const Parameters = {
  StoryImageSecretArn: {...string, Default:''},
  Vpc: { Type: 'AWS::EC2::VPC::Id' }, PublicSubnets: { Type: 'List<AWS::EC2::Subnet::Id>' },
  PrivateSubnets: { Type: 'List<AWS::EC2::Subnet::Id>' }, CertificateArn: string,
  HostName: { ...string, AllowedPattern: '[a-z0-9.-]+' }, LoginPrefix: { ...string, AllowedPattern: '[a-z0-9-]+' },
  AlexaRedirects: { Type: 'CommaDelimitedList' }, MongoSecretArn: string, ApiImage: string, WorkerImage: string,
  AlarmTopicArn: string, Family: { ...string, AllowedPattern: '[a-z0-9-]{1,48}', Default: 'home' },
  Device: { ...string, AllowedPattern: 'sensor-[a-z0-9-]{1,48}', Default: 'sensor-scale' },
}
const origin = join('https://', ref('HostName'))
const domain = join('https://', ref('LoginPrefix'), '.auth.ap-southeast-2.amazoncognito.com')
const client = (name, callbacks, secret) => resource('AWS::Cognito::UserPoolClient', {
  ClientName: name, UserPoolId: ref('Pool'), AllowedOAuthFlowsUserPoolClient: true,
  AllowedOAuthFlows: ['code'], AllowedOAuthScopes: ['openid'], SupportedIdentityProviders: ['COGNITO'],
  GenerateSecret: secret, CallbackURLs: callbacks, LogoutURLs: [join(origin, '/')],
  PreventUserExistenceErrors: 'ENABLED', EnableTokenRevocation: true,
})
const secret = () => resource('AWS::SecretsManager::Secret', {
  GenerateSecretString: { PasswordLength: 56, ExcludePunctuation: true },
})
const statements = ['worker', 'nova'].flatMap(name => JSON.parse(read('../phase2/' + name + '.json')).Statement)
statements.push({Effect:'Allow', Action:['dynamodb:GetItem','dynamodb:PutItem','dynamodb:DeleteItem'], Resource:attr('RecipeTable')})
const env = values => Object.entries(values).map(([Name, Value]) => ({ Name, Value }))
const container = (Name, image, extra, secrets) => ({
  Name, Essential: true, Image: ref(image), Environment: env({
    RECIPE_TABLE: ref('RecipeTable'), APP_MODE: 'aws', AWS_REGION: 'ap-southeast-2', S3_BUCKET_NAME: 'andaaz-se-bits100-sydney-team2', ...extra,
  }),
  Secrets: Object.entries({ WORKER_TOKEN: 'WorkerToken', ...secrets }).map(([Name, key]) => ({ Name, ValueFrom: ref(key) })),
  LogConfiguration: { LogDriver: 'awslogs', Options: { 'awslogs-group': ref('Logs'),
    'awslogs-region': ref('AWS::Region'), 'awslogs-stream-prefix': 'andaaz' } },
})
const alarm = (MetricName, Namespace, Dimensions, Threshold = 1) => resource('AWS::CloudWatch::Alarm', {
  MetricName, Namespace, Dimensions, Threshold, ComparisonOperator: 'GreaterThanOrEqualToThreshold',
  EvaluationPeriods: 1, Period: 300, Statistic: 'Sum', TreatMissingData: 'notBreaching',
  AlarmActions: [ref('AlarmTopicArn')],
})
const Resources = {
  RecipeTable: { ...resource('AWS::DynamoDB::Table', {
    BillingMode:'PAY_PER_REQUEST', AttributeDefinitions:[{AttributeName:'pk',AttributeType:'S'}],
    KeySchema:[{AttributeName:'pk',KeyType:'HASH'}],
    TimeToLiveSpecification:{AttributeName:'expiresAt',Enabled:true},
    SSESpecification:{SSEEnabled:true},
  }), DeletionPolicy:'Retain', UpdateReplacePolicy:'Retain' },
  Pool: { ...resource('AWS::Cognito::UserPool', {
    UsernameAttributes: ['email'], AutoVerifiedAttributes: ['email'], AdminCreateUserConfig: { AllowAdminCreateUserOnly: true },
    Policies: { PasswordPolicy: { MinimumLength: 14 } },
  }), DeletionPolicy: 'Retain', UpdateReplacePolicy: 'Retain' },
  Domain: resource('AWS::Cognito::UserPoolDomain', { Domain: ref('LoginPrefix'), UserPoolId: ref('Pool') }),
  FamilyGroup: resource('AWS::Cognito::UserPoolGroup', { GroupName: join('family-', ref('Family')), UserPoolId: ref('Pool') }),
  WebClient: client('Web', [join(origin, '/auth/callback')], false),
  AlexaClient: client('Alexa', ref('AlexaRedirects'), true),
  WorkerToken: secret(), IngestToken: secret(),
  ExecutionRole: role('ecs-tasks.amazonaws.com', {
    ManagedPolicyArns: ['arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy'],
    Policies: [{ PolicyName: 'Startup', PolicyDocument: policy([{ Effect: 'Allow', Action: 'secretsmanager:GetSecretValue',
      Resource: [ref('WorkerToken'), ref('IngestToken'), ref('MongoSecretArn'),optionalArtSecret(ref('StoryImageSecretArn'))] }]) }],
  }),
  TaskRole: role('ecs-tasks.amazonaws.com', { Policies: [{ PolicyName: 'Cooking', PolicyDocument: policy(statements) }] }),
  Logs: resource('AWS::Logs::LogGroup', { RetentionInDays: 14 }),
  Cluster: resource('AWS::ECS::Cluster', {}),
  Task: resource('AWS::ECS::TaskDefinition', {
    NetworkMode: 'awsvpc', RequiresCompatibilities: ['FARGATE'], Cpu: '1024', Memory: '4096',
    ExecutionRoleArn: attr('ExecutionRole'), TaskRoleArn: attr('TaskRole'),
    ContainerDefinitions: [
      container('worker', 'WorkerImage', { HOST: '127.0.0.1', USE_TASK_ROLE: 'true' }, {}),
      { ...container('api', 'ApiImage', {
        NODE_ENV: 'production', HOST: '0.0.0.0', COGNITO_POOL: ref('Pool'), COGNITO_CLIENT: ref('WebClient'),
        ALEXA_CLIENT: ref('AlexaClient'), COGNITO_DOMAIN: domain, PUBLIC_ORIGIN: origin,
      }, { MONGODB_URI: 'MongoSecretArn', INGEST_TOKEN: 'IngestToken' }), PortMappings: [{ ContainerPort: 5000 }] },
    ],
  }),
  PublicGroup: resource('AWS::EC2::SecurityGroup', { GroupDescription: 'HTTPS entrance', VpcId: ref('Vpc'),
    SecurityGroupIngress: [{ IpProtocol: 'tcp', FromPort: 443, ToPort: 443, CidrIp: '0.0.0.0/0' }] }),
  TaskGroup: resource('AWS::EC2::SecurityGroup', { GroupDescription: 'Only the load balancer', VpcId: ref('Vpc'),
    SecurityGroupIngress: [{ IpProtocol: 'tcp', FromPort: 5000, ToPort: 5000, SourceSecurityGroupId: attr('PublicGroup', 'GroupId') }] }),
  Balancer: resource('AWS::ElasticLoadBalancingV2::LoadBalancer', {
    SecurityGroups: [attr('PublicGroup', 'GroupId')], Subnets: ref('PublicSubnets'),
    LoadBalancerAttributes: [{ Key: 'idle_timeout.timeout_seconds', Value: '180' }],
  }),
  Targets: resource('AWS::ElasticLoadBalancingV2::TargetGroup', {
    Port: 5000, Protocol: 'HTTP', VpcId: ref('Vpc'), TargetType: 'ip', HealthCheckPath: '/api/health',
    HealthCheckTimeoutSeconds: 10, HealthCheckIntervalSeconds: 30,
  }),
  Listener: resource('AWS::ElasticLoadBalancingV2::Listener', {
    LoadBalancerArn: ref('Balancer'), Protocol: 'HTTPS', Port: 443, Certificates: [{ CertificateArn: ref('CertificateArn') }],
    SslPolicy: 'ELBSecurityPolicy-TLS13-1-2-2021-06',
    DefaultActions: [{ Type: 'forward', TargetGroupArn: ref('Targets') }],
  }),
  Service: { DependsOn: 'Listener', ...resource('AWS::ECS::Service', {
    Cluster: ref('Cluster'), TaskDefinition: ref('Task'), LaunchType: 'FARGATE', DesiredCount: 1,
    DeploymentConfiguration: { DeploymentCircuitBreaker: { Enable: true, Rollback: true } },
    HealthCheckGracePeriodSeconds: 120, NetworkConfiguration: { AwsvpcConfiguration: {
      SecurityGroups: [attr('TaskGroup', 'GroupId')], Subnets: ref('PrivateSubnets'), AssignPublicIp: 'DISABLED',
    } }, LoadBalancers: [{ ContainerName: 'api', ContainerPort: 5000, TargetGroupArn: ref('Targets') }],
  }) },
  Capacity: resource('AWS::ApplicationAutoScaling::ScalableTarget', {
    MinCapacity: 1, MaxCapacity: 3, ScalableDimension: 'ecs:service:DesiredCount', ServiceNamespace: 'ecs',
    ResourceId: join('service/', ref('Cluster'), '/', attr('Service', 'Name')),
    RoleARN: join('arn:aws:iam::', ref('AWS::AccountId'),
      ':role/aws-service-role/ecs.application-autoscaling.amazonaws.com/AWSServiceRoleForApplicationAutoScaling_ECSService'),
  }),
  CpuPolicy: resource('AWS::ApplicationAutoScaling::ScalingPolicy', {
    PolicyName: 'KitchenCpu', PolicyType: 'TargetTrackingScaling', ScalingTargetId: ref('Capacity'),
    TargetTrackingScalingPolicyConfiguration: {
      PredefinedMetricSpecification: { PredefinedMetricType: 'ECSServiceAverageCPUUtilization' },
      TargetValue: 65, ScaleInCooldown: 300, ScaleOutCooldown: 120,
    },
  }),
  LambdaRole: lambdaRole(),
  Ingest: lambda('../../iot/ingest.cjs', { API_ORIGIN: origin,
    INGEST_TOKEN: join('{{resolve:secretsmanager:', ref('IngestToken'), ':SecretString}}') }),
  SensorRule: resource('AWS::IoT::TopicRule', { TopicRulePayload: {
    AwsIotSqlVersion: '2016-03-23', RuleDisabled: false, Actions: [{ Lambda: { FunctionArn: attr('Ingest') } }],
    Sql: "SELECT topic(2) AS family, topic(3) AS device, id, videoSeconds, grams, celsius, capturedAt FROM 'andaaz/+/+/readings'",
  } }),
  AllowIoT: resource('AWS::Lambda::Permission', { Action: 'lambda:InvokeFunction', FunctionName: ref('Ingest'),
    Principal: 'iot.amazonaws.com', SourceArn: attr('SensorRule'), SourceAccount: ref('AWS::AccountId') }),
  DevicePolicy: resource('AWS::IoT::Policy', { PolicyDocument: policy([
    { Effect: 'Allow', Action: 'iot:Connect', Resource: join('arn:aws:iot:ap-southeast-2:958772492248:client/', ref('Device')) },
    { Effect: 'Allow', Action: 'iot:Publish', Resource: join('arn:aws:iot:ap-southeast-2:958772492248:topic/andaaz/',
      ref('Family'), '/', ref('Device'), '/readings') },
  ]) }),
  JobFailures: resource('AWS::Logs::MetricFilter', { LogGroupName: ref('Logs'), FilterPattern: '{ $.stage = "FAILED" }',
    MetricTransformations: [{ MetricName: 'JobFailures', MetricNamespace: 'AndaazSe', MetricValue: '1' }] }),
  Unhealthy: alarm('UnHealthyHostCount', 'AWS/ApplicationELB', [
    { Name: 'LoadBalancer', Value: attr('Balancer', 'LoadBalancerFullName') },
    { Name: 'TargetGroup', Value: attr('Targets', 'TargetGroupFullName') },
  ], 3),
  JobsAlarm: alarm('JobFailures', 'AndaazSe', []),
  IngestAlarm: alarm('Errors', 'AWS/Lambda', [{ Name: 'FunctionName', Value: ref('Ingest') }]),
  ApiAlarm: alarm('HTTPCode_Target_5XX_Count', 'AWS/ApplicationELB',
    [{ Name: 'LoadBalancer', Value: attr('Balancer', 'LoadBalancerFullName') }], 3),
}
Resources.Task.Properties.ContainerDefinitions[0].Secrets.push(optionalArtSecret({
  Name:'STORY_IMAGE_KEY', ValueFrom:ref('StoryImageSecretArn')
}))
write('sydney', { Parameters, Conditions:{HasStoryKey:{'Fn::Not':[{'Fn::Equals':[ref('StoryImageSecretArn'),'']}]}}, Resources, Outputs: {
  DnsTarget: output(attr('Balancer', 'DNSName')), Pool: output(ref('Pool')), AlexaClient: output(ref('AlexaClient')),
  Login: output(domain), DevicePolicy: output(ref('DevicePolicy')), Site: output(origin),
} })
