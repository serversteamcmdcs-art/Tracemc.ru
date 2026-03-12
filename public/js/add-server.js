document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('add-server-form');
    const token = localStorage.getItem('authToken');
    const fileInput = document.getElementById('banner_file');
    const filePreview = document.getElementById('file-preview');
    const previewImage = document.getElementById('preview-image');

    // Check if user is authenticated
    if (!token) {
        alert('Нужно авторизоваться для добавления сервера');
        window.location.href = '/login.html';
        return;
    }

    // File upload handling
    fileInput.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (file) {
            // Validate file type
            if (!file.type.startsWith('image/')) {
                alert('Пожалуйста, выберите файл изображения');
                e.target.value = '';
                return;
            }

            // Validate file size (5MB)
            if (file.size > 5 * 1024 * 1024) {
                alert('Размер файла не должен превышать 5MB');
                e.target.value = '';
                return;
            }

            // Show preview
            const reader = new FileReader();
            reader.onload = function(e) {
                previewImage.src = e.target.result;
                filePreview.style.display = 'block';
            };
            reader.readAsDataURL(file);
        }
    });

    form.addEventListener('submit', handleAddServer);
});

let uploadedBannerUrl = null;

function removeBanner() {
    document.getElementById('banner_file').value = '';
    document.getElementById('file-preview').style.display = 'none';
    uploadedBannerUrl = null;
}

async function handleAddServer(e) {
    e.preventDefault();

    const name = document.getElementById('name').value;
    const description = document.getElementById('description').value;
    const ip_address = document.getElementById('ip_address').value;
    const domain = document.getElementById('domain').value;
    const version = document.getElementById('version').value;
    const boost_type = document.getElementById('boost_type').value;
    const banner_url_input = document.getElementById('banner_url').value;
    const fileInput = document.getElementById('banner_file');
    const token = localStorage.getItem('authToken');

    // Validate inputs
    if (!name.trim()) {
        alert('Пожалуйста, введите название сервера');
        return;
    }

    if (!ip_address.trim() && !domain.trim()) {
        alert('Пожалуйста, введите либо IP адрес, либо домен');
        return;
    }

    // Validate domain format if provided
    if (domain && domain.trim() && !isValidDomain(domain)) {
        alert('Пожалуйста, введите корректный домен');
        return;
    }

    // Validate IP address format if provided
    if (ip_address && ip_address.trim() && !isValidIP(ip_address)) {
        alert('Пожалуйста, введите корректный IP адрес');
        return;
    }

    try {
        let banner_url = banner_url_input;
        
        // If file is selected, upload it first
        if (fileInput.files[0]) {
            const formData = new FormData();
            formData.append('banner', fileInput.files[0]);
            
            const uploadResponse = await fetch('/api/upload-banner', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`
                },
                body: formData
            });

            const uploadData = await uploadResponse.json();
            
            if (!uploadResponse.ok) {
                throw new Error(uploadData.error || 'Failed to upload banner');
            }
            
            banner_url = uploadData.bannerUrl;
            uploadedBannerUrl = banner_url;
        }

        // Prepare server data
        const serverData = { name, description, ip_address, domain, version, banner_url };
        
        // Add boost type if selected
        if (boost_type) {
            serverData.boost_type = boost_type;
        }

        const response = await fetch('/api/servers', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(serverData)
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Failed to add server');
        }

        alert('Сервер успешно добавлен!');
        window.location.href = '/';

    } catch (error) {
        console.error('Error adding server:', error);
        alert(`Ошибка добавления сервера: ${error.message}`);
    }
function isValidIP(ip) {
    const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/;
    const parts = ip.split('.');
    return ipRegex.test(ip) && parts.every(part => parseInt(part, 10) <= 255);
}
}

function isValidIP(ip) {
    const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/;
    const parts = ip.split('.');
    return ipRegex.test(ip) && parts.every(part => parseInt(part, 10) <= 255);
}

function isValidDomain(domain) {
    // Updated domain validation regex to allow subdomains like mc.reallyworld.ru
    const domainRegex = /^(?!:\/\/)([a-zA-Z0-9-]+\.)*[a-zA-Z0-9-]+\.[a-zA-Z]{2,}$/;
    return domainRegex.test(domain);
}
