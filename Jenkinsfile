// =================================================================
// HELPER FUNCTION: สร้างฟังก์ชันสำหรับส่ง Notification ไปยัง n8n
// [MODIFIED] เพิ่ม hostIp และเปลี่ยน localhost
// =================================================================

def sendNotificationToN8n(String status, String stageName, String imageTag, String containerName, String hostPort, String hostIp) { // [MODIFIED] Added hostIp
    script {
        withCredentials([string(credentialsId: 'n8n-webhook', variable: 'N8N_WEBHOOK_URL')]) {
            def payload = [
                project  : env.JOB_NAME,
                stage    : stageName,
                status   : status,
                build    : env.BUILD_NUMBER,
                image    : "${env.DOCKER_REPO}:${imageTag}",
                container: containerName,
                url      : "http://${hostIp}:${hostPort}/", // [MODIFIED] Use hostIp instead of localhost
                timestamp: new Date().format("yyyy-MM-dd'T'HH:mm:ssXXX")
            ]
            def body = groovy.json.JsonOutput.toJson(payload)
            try {
                httpRequest acceptType: 'APPLICATION_JSON',
                            contentType: 'APPLICATION_JSON',
                            httpMode: 'POST',
                            requestBody: body,
                            url: N8N_WEBHOOK_URL,
                            validResponseCodes: '200:299'
                echo "n8n webhook (${status}) sent successfully."
            } catch (err) {
                echo "Failed to send n8n webhook (${status}): ${err}"
            }
        }
    }
}

pipeline {
    agent any

    options {
        skipDefaultCheckout(true)
    }

    environment {
        DOCKER_HUB_CREDENTIALS_ID = 'dockerhub-cred'
        DOCKER_REPO               = 'poorijak556/borrow-cmm-api'

        DEV_APP_NAME              = 'borrow-api-dev'
        DEV_HOST_PORT             = '3001'

        PROD_APP_NAME             = 'borrow-api-prod'
        PROD_HOST_PORT            = '3000'

        // ========================================================
        // [NEW] เพิ่มตัวแปรสำหรับ Remote Server
        // ========================================================
        SSH_CREDENTIALS_ID        = 'remote-deploy-borrow-api' // ID ของ SSH Credential ที่สร้างใน Jenkins
        REMOTE_USER               = 'deploy'            // User บนเครื่องปลายทาง
        REMOTE_HOST_IP            = '192.168.1.55' // IP ของเครื่องปลายทาง
    }

    parameters {
        choice(name: 'ACTION', choices: ['Build & Deploy', 'Rollback'], description: 'เลือก Action ที่ต้องการ')
        string(name: 'ROLLBACK_TAG', defaultValue: '', description: 'สำหรับ Rollback: ใส่ Image Tag ที่ต้องการ (เช่น Git Hash หรือ dev-123)')
        choice(name: 'ROLLBACK_TARGET', choices: ['dev', 'prod'], description: 'สำหรับ Rollback: เลือกว่าจะ Rollback ที่ Environment ไหน')
    }

    stages {
        // =================================================================
        // BUILD STAGES: (ไม่มีการเปลี่ยนแปลง)
        // =================================================================

        stage('Checkout') {
            when { expression { params.ACTION == 'Build & Deploy' } }
            steps {
                echo 'Checking out code...'
                checkout scm
            }
        }

        stage('Install') {
            when { expression { params.ACTION == 'Build & Deploy' } }
            steps {
                echo 'Installing dependencies inside Docker environment...'
                script {
                    docker.image('node:22-alpine').inside {
                        sh '''
                            if [ -f package-lock.json ]; then npm ci; else npm install; fi
                        '''
                    }
                }
            }
        }

        stage('Build & Push Docker Image') {
            when { expression { params.ACTION == 'Build & Deploy' } }
            steps {
                script {
                    def imageTag = (env.BRANCH_NAME == 'main') ? sh(script: 'git rev-parse --short HEAD', returnStdout: true).trim() : "dev-${env.BUILD_NUMBER}"
                    env.IMAGE_TAG = imageTag

                    docker.withRegistry('https://index.docker.io/v1/', DOCKER_HUB_CREDENTIALS_ID) {
                        echo "Building image: ${DOCKER_REPO}:${env.IMAGE_TAG}"
                        def customImage = docker.build("${DOCKER_REPO}:${env.IMAGE_TAG}", '--target production .')

                        echo 'Pushing images to Docker Hub...'
                        customImage.push()
                        if (env.BRANCH_NAME == 'main') {
                            customImage.push('latest')
                        }
                    }
                }
            }
        }

        // =================================================================
        // DEPLOY STAGES: [MODIFIED]
        // =================================================================

        stage('Deploy to DEV (Remote Server)') { // [MODIFIED] Changed name
            when {
                expression { params.ACTION == 'Build & Deploy' }
                branch 'develop'
            }
            steps {
                script {
                    // [MODIFIED] สร้าง command string
                    def deployCmd = """
                        echo 'Deploying container ${DEV_APP_NAME} on REMOTE server...'
                        docker pull ${DOCKER_REPO}:${env.IMAGE_TAG}
                        docker stop ${DEV_APP_NAME} || true
                        docker rm ${DEV_APP_NAME} || true
                        docker run -d --name ${DEV_APP_NAME} -p ${DEV_HOST_PORT}:3000 --env-file /root/apps/borrow-api/.env ${DOCKER_REPO}:${env.IMAGE_TAG}
                        docker exec ${DEV_APP_NAME} npx prisma migrate deploy || true
                        docker image prune -af || true
                        docker ps --filter name=${DEV_APP_NAME} --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}'
                    """

                    // [MODIFIED] ใช้ sshagent ห่อ sh command
                    sshagent(credentials: [env.SSH_CREDENTIALS_ID]) {
                        sh "ssh -o StrictHostKeyChecking=no ${env.REMOTE_USER}@${env.REMOTE_HOST_IP} \"${deployCmd}\""
                    }
                }
            }
            post {
                success {
                    // [MODIFIED] ส่ง IP ของ Remote Server ไปด้วย
                    sendNotificationToN8n('success', 'Deploy to DEV (Remote Server)', env.IMAGE_TAG, env.DEV_APP_NAME, env.DEV_HOST_PORT, env.REMOTE_HOST_IP)
                }
            }
        }

        stage('Approval for Production') {
            when {
                expression { params.ACTION == 'Build & Deploy' }
                branch 'main'
            }
            steps {
                timeout(time: 1, unit: 'HOURS') {
                    // [MODIFIED] อัปเดตข้อความให้ชัดเจนว่าไป Remote
                    input message: "Deploy image tag '${env.IMAGE_TAG}' to PRODUCTION (Remote Server: ${REMOTE_HOST_IP} on port ${PROD_HOST_PORT})?"
                }
            }
        }

        stage('Deploy to PRODUCTION (Remote Server)') { // [MODIFIED] Changed name
            when {
                expression { params.ACTION == 'Build & Deploy' }
                branch 'main'
            }
            steps {
                script {
                    // [MODIFIED] สร้าง command string
                    def deployCmd = """
                        echo 'Deploying container ${PROD_APP_NAME} on REMOTE server...'
                        docker pull ${DOCKER_REPO}:${env.IMAGE_TAG}
                        docker stop ${PROD_APP_NAME} || true
                        docker rm ${PROD_APP_NAME} || true
                        docker run -d --name ${PROD_APP_NAME} -p ${PROD_HOST_PORT}:3000 --env-file /root/apps/borrow-api/.env ${DOCKER_REPO}:${env.IMAGE_TAG}
                        docker exec ${PROD_APP_NAME} npx prisma migrate deploy || true
                        docker image prune -af || true
                        docker ps --filter name=${PROD_APP_NAME} --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}'
                    """

                    // [MODIFIED] ใช้ sshagent ห่อ sh command
                    sshagent(credentials: [env.SSH_CREDENTIALS_ID]) {
                        sh "ssh -o StrictHostKeyChecking=no ${env.REMOTE_USER}@${env.REMOTE_HOST_IP} \"${deployCmd}\""
                    }
                }
            }
            post {
                success {
                    // [MODIFIED] ส่ง IP ของ Remote Server ไปด้วย
                    sendNotificationToN8n('success', 'Deploy to PRODUCTION (Remote Server)', env.IMAGE_TAG, env.PROD_APP_NAME, env.PROD_HOST_PORT, env.REMOTE_HOST_IP)
                }
            }
        }

        // =================================================================
        // ROLLBACK STAGE: [MODIFIED]
        // =================================================================
        stage('Execute Rollback (Remote)') { // [MODIFIED] Changed name
            when { expression { params.ACTION == 'Rollback' } }
            steps {
                script {
                    if (params.ROLLBACK_TAG.trim().isEmpty()) {
                        error "เมื่อเลือก Rollback กรุณาระบุ 'ROLLBACK_TAG'"
                    }

                    def targetAppName = (params.ROLLBACK_TARGET == 'dev') ? DEV_APP_NAME : PROD_APP_NAME
                    def targetHostPort = (params.ROLLBACK_TARGET == 'dev') ? DEV_HOST_PORT : PROD_HOST_PORT
                    def imageToDeploy = "${DOCKER_REPO}:${params.ROLLBACK_TAG.trim()}"

                    echo "ROLLING BACK ${params.ROLLBACK_TARGET.toUpperCase()} on REMOTE server to image: ${imageToDeploy}"

                    // [MODIFIED] สร้าง command string
                    def deployCmd = """
                        docker pull ${imageToDeploy}
                        docker stop ${targetAppName} || true
                        docker rm ${targetAppName} || true
                        docker run -d --name ${targetAppName} -p ${targetHostPort}:3000 --env-file /root/apps/borrow-api/.env ${imageToDeploy}
                        docker image prune -af || true
                    """

                    // [MODIFIED] ใช้ sshagent ห่อ sh command
                    sshagent(credentials: [env.SSH_CREDENTIALS_ID]) {
                        sh "ssh -o StrictHostKeyChecking=no ${env.REMOTE_USER}@${env.REMOTE_HOST_IP} \"${deployCmd}\""
                    }
                }
            }
            post {
                success {
                    // [MODIFIED] ส่ง IP ของ Remote Server ไปด้วย และต้องดึงตัวแปรมาไว้นอก script block
                    script {
                        def targetAppName = (params.ROLLBACK_TARGET == 'dev') ? env.DEV_APP_NAME : env.PROD_APP_NAME
                        def targetHostPort = (params.ROLLBACK_TARGET == 'dev') ? env.DEV_HOST_PORT : env.PROD_HOST_PORT
                        sendNotificationToN8n('success', "Rollback ${params.ROLLBACK_TARGET.toUpperCase()}", params.ROLLBACK_TAG, targetAppName, targetHostPort, env.REMOTE_HOST_IP)
                    }
                }
            }
        }
    }

    post {
        always {
            script {
                // [MODIFIED] การลบ image บน agent (Jenkins server) ยังคงเหมือนเดิม
                if (params.ACTION == 'Build & Deploy') {
                    echo 'Cleaning up Docker images and build cache on agent...'
                    try {
                        sh """
                            docker image rm -f ${DOCKER_REPO}:${env.IMAGE_TAG} || true
                            docker image rm -f ${DOCKER_REPO}:latest || true
                            docker system prune -f || true
                            docker builder prune -f || true
                        """
                    } catch (err) {
                        echo 'Could not clean up images, but continuing...'
                    }
                }
                echo 'Cleaning up workspace...'
                cleanWs()
            }
        }
        failure {
            sendNotificationToN8n('failed', 'Pipeline Failed', 'N/A', 'N/A', 'N/A', 'N/A') // [MODIFIED]
        }
    }
}
